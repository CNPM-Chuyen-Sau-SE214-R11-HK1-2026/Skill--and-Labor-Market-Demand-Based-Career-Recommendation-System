package com.cnpm.careerrecommendation.module.ingestion;

import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import com.cnpm.careerrecommendation.module.admin.audit.AdminAuditService;
import com.cnpm.careerrecommendation.repository.OccupationSkillRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class PublicationService {
    private static final Set<String> BINDINGS = Set.of("OCCUPATION", "SKILL");
    private static final Set<String> REGIONS = Set.of("HCMC", "HANOI", "DANANG");
    private final JdbcTemplate db;
    private final ObjectMapper json;
    private final AdminAuditService audit;
    private final boolean enabled;
    private final boolean sampledEnabled;
    private final String verifiedSampleScope;

    PublicationService(JdbcTemplate db, ObjectMapper json, AdminAuditService audit,
                       @Value("${CAREERREC_DATA_PUBLICATION_ENABLED:false}") boolean enabled,
                       @Value("${CAREERREC_DATA_SAMPLE_PUBLICATION_ENABLED:false}") boolean sampledEnabled,
                       @Value("${CAREERREC_DATA_VERIFIED_SAMPLE_SCOPE:}") String verifiedSampleScope) {
        this.db = db;
        this.json = json;
        this.audit = audit;
        this.enabled = enabled;
        this.sampledEnabled = sampledEnabled;
        this.verifiedSampleScope = verifiedSampleScope;
    }

    record Item(long id, String provider, String kind, String externalId, String version,
                String outcome, String reason, String target, BigDecimal value) {}
    record Preview(boolean enabled, String token, long inserted, long updated, long unchanged,
                   long conflicting, long rejected, List<Item> items) {}
    private record Revision(long target, long publication, String before) {}
    private record Plan(Item item, Map<String, Object> row, JsonNode payload, String fingerprint, Revision revision) {}

    Preview preview(List<Long> ids) {
        return previewOf(plan(validIds(ids)));
    }

    @Transactional
    long publish(List<Long> ids, String expectedToken, String evidence, AuthenticatedUser actor) {
        if (!enabled) throw conflict("Công tắc xuất bản đang tắt");
        if (evidence == null || evidence.strip().length() < 12 || evidence.length() > 2000)
            throw invalid("Cần ghi bằng chứng đối chiếu từ 12 đến 2.000 ký tự");
        if (expectedToken == null || !expectedToken.matches("[a-f0-9]{64}")) throw invalid("Mã xem trước không hợp lệ");
        ids = validIds(ids);
        lock();
        var existing = db.queryForList("select id from data_publications where preview_token=? and rolled_back_at is null",
                Long.class, expectedToken);
        if (!existing.isEmpty()) return existing.get(0);
        // Khóa tự nhiên do unique constraint bảo vệ khi thao tác Admin thủ công chạy đồng thời.
        for (long id : ids) db.queryForList("select id from data_sync_observations where id=? for update", Long.class, id);
        var plans = plan(ids);
        Preview preview = previewOf(plans);
        if (!preview.token().equals(expectedToken)) throw conflict("Dữ liệu đã thay đổi, cần xem trước lại");
        if (preview.conflicting() + preview.rejected() > 0 || preview.inserted() + preview.updated() == 0)
            throw conflict("Lô có xung đột, bị từ chối hoặc không có dữ liệu mới");
        long publication = db.queryForObject("""
                insert into data_publications(preview_token,evidence,actor_id,actor_label) values(?,?,?,?) returning id
                """, Long.class, expectedToken, evidence.strip(), actor.userId(), actor.email());
        for (Plan next : plans) {
            if (!changesData(next.item())) continue;
            apply(publication, next);
        }
        audit.record(actor.userId(), actor.email(), "DATA_PUBLICATION_CREATED", "DATA_PUBLICATION", publication,
                "Đã thêm " + preview.inserted() + " và cập nhật " + preview.updated() + " bản ghi nguồn");
        return publication;
    }

    private void lock() {
        db.execute("select pg_advisory_xact_lock(" + OccupationSkillRepository.PUBLICATION_LOCK + ")");
    }

    private List<Plan> plan(List<Long> ids) {
        var result = new ArrayList<Plan>();
        var targets = new java.util.HashSet<String>();
        var scopes = new java.util.HashMap<String, String>();
        for (long id : ids) {
            var rows = db.queryForList("select *,payload::text as payload_text from data_sync_observations where id=?", id);
            if (rows.isEmpty()) {
                result.add(new Plan(new Item(id, "", "", "", "", "REJECTED", "Không tìm thấy quan sát", "", null),
                        Map.of(), null, "", null));
                continue;
            }
            var row = rows.get(0);
            JsonNode payload;
            try { payload = json.readTree((String) row.get("payload_text")); }
            catch (java.io.IOException error) { throw new IllegalStateException("Không đọc được quan sát đã lưu", error); }
            Plan choice = classify(id, row, payload);
            Item item = choice.item();
            if (changesData(item)) {
                String identity = switch (item.kind()) {
                    case "OCCUPATION", "SKILL" -> item.provider() + "/" + item.externalId();
                    case "SAMPLED_LMI" -> row.get("occupation_id") + "/" + item.target() + "/" + row.get("observed_on");
                    default -> item.target();
                };
                String priorScope = "SAMPLED_LMI".equals(item.kind())
                        ? scopes.putIfAbsent(row.get("occupation_id") + "/" + item.target(), item.externalId()) : null;
                if (!targets.add(item.kind() + "/" + identity) || (priorScope != null && !priorScope.equals(item.externalId())))
                    choice = result(id, row, payload, "CONFLICT", "Đích bị trùng hoặc khác phạm vi trong cùng lô", item.target(), item.value());
            }
            result.add(choice);
        }
        return result;
    }

    private Plan classify(long id, Map<String, Object> row, JsonNode payload) {
        String kind = (String) row.get("kind");
        if (!"APPROVED".equals(row.get("status")))
            return result(id, row, payload, "REJECTED", "Quan sát chưa được duyệt", "", null);
        var active = activeItem(id);
        if (active != null) {
            long target = (Long) active.get("target_id");
            String table = switch (kind) {
                case "OCCUPATION_SKILL" -> "occupation_skills";
                case "SAMPLED_LMI" -> "market_demand_indicators";
                default -> null;
            };
            boolean superseded = "OCCUPATION_SKILL".equals(kind) && Boolean.TRUE.equals(db.queryForObject("""
                    select exists(select 1 from data_publication_items i join data_publications p on p.id=i.publication_id
                    where i.previous_publication_id=? and i.target_kind='OCCUPATION_SKILL'
                      and i.target_id=? and p.rolled_back_at is null)
                    """, Boolean.class, active.get("publication_id"), target));
            boolean same = superseded || (table == null
                    ? Long.valueOf(target).equals(row.get("OCCUPATION".equals(kind) ? "occupation_id" : "skill_id"))
                    : java.util.Objects.equals(active.get("row_image"), snapshot(table, target, false)));
            return result(id, row, payload, same ? "UNCHANGED" : "CONFLICT",
                    same ? "Quan sát đã xuất bản" : "Đích đã thay đổi sau khi xuất bản", String.valueOf(target), null);
        }
        Long occupation = (Long) row.get("occupation_id");
        Long skill = (Long) row.get("skill_id");
        String provider = (String) row.get("provider");
        if (BINDINGS.contains(kind) && "ONET".equals(provider)) {
            Long target = "OCCUPATION".equals(kind) ? occupation : skill;
            if (target == null) return result(id, row, payload, "REJECTED", "Thiếu đối tượng nội bộ", "", null);
            Long activeTarget = binding(provider, kind, (String) row.get("external_id"));
            return result(id, row, payload, activeTarget == null ? "INSERTED" : activeTarget.equals(target) ? "UNCHANGED" : "CONFLICT",
                    activeTarget == null ? "Thêm ánh xạ nguồn cho bản ghi hiện hữu" : "Đã có ánh xạ nguồn đang hiệu lực", target.toString(), null);
        }
        if ("OCCUPATION_SKILL".equals(kind) && "ONET".equals(provider)) {
            if (occupation == null || skill == null || !payload.path("importance").isNumber())
                return result(id, row, payload, "REJECTED", "Thiếu ánh xạ hoặc mức quan trọng", "", null);
            if (!occupation.equals(binding(provider, "OCCUPATION", payload.path("occupationCode").asText()))
                    || !skill.equals(binding(provider, "SKILL", payload.path("skillCode").asText())))
                return result(id, row, payload, "REJECTED", "Cần xuất bản cả hai ánh xạ nghề và kỹ năng trước", "", null);
            BigDecimal importance = payload.path("importance").decimalValue();
            if (importance.compareTo(BigDecimal.ONE) < 0 || importance.compareTo(BigDecimal.valueOf(5)) > 0)
                return result(id, row, payload, "REJECTED", "Mức quan trọng ngoài thang 1–5", "", null);
            BigDecimal weight = importance.divide(BigDecimal.valueOf(5), 2, RoundingMode.HALF_UP);
            var matches = db.queryForList("select id,importance_weight,is_required from occupation_skills where occupation_id=? and skill_id=?",
                    occupation, skill);
            String target = occupation + " / " + skill;
            if (matches.isEmpty()) return result(id, row, payload, "INSERTED", "Thêm liên kết bổ trợ", target, weight);
            var old = matches.get(0);
            boolean same = ((BigDecimal) old.get("importance_weight")).compareTo(weight) == 0 && Boolean.FALSE.equals(old.get("is_required"));
            long targetId = (Long) old.get("id");
            var owners = db.queryForList("""
                    select i.publication_id,i.published_row::text as row_image,o.provider,o.external_id,o.source_version
                    from data_publication_items i join data_publications p on p.id=i.publication_id
                    join data_sync_observations o on o.id=i.observation_id
                    where i.target_kind='OCCUPATION_SKILL' and i.target_id=? and p.rolled_back_at is null
                    order by p.id desc limit 1
                    """, targetId);
            if (!owners.isEmpty()) {
                var owner = owners.get(0);
                String before = snapshot("occupation_skills", targetId, false);
                if (!provider.equals(owner.get("provider")) || !row.get("external_id").equals(owner.get("external_id"))
                        || before == null || !before.equals(owner.get("row_image")))
                    return result(id, row, payload, "CONFLICT", "Quyền sở hữu nguồn hoặc dữ liệu hiện tại đã thay đổi", target, weight);
                if (Boolean.FALSE.equals(old.get("is_required"))
                        && newerVersion((String) row.get("source_version"), (String) owner.get("source_version"))) {
                    Plan update = result(id, row, payload, "UPDATED", "Cập nhật phiên bản nguồn, giữ nguyên mã liên kết", target, weight);
                    return new Plan(update.item(), row, payload, update.fingerprint() + "/" + owner.get("publication_id") + "/" + before,
                            new Revision(targetId, (Long) owner.get("publication_id"), before));
                }
            }
            return result(id, row, payload, same ? "UNCHANGED" : "CONFLICT", "Giữ liên kết hiện hữu", target, weight);
        }
        if ("SAMPLED_LMI".equals(kind) && "TECHJOBS".equals(provider)) {
            return sample(id, row, payload, occupation);
        }
        return result(id, row, payload, "REJECTED", "Nguồn hoặc loại dữ liệu chưa hỗ trợ xuất bản", "", null);
    }

    private Plan sample(long id, Map<String, Object> row, JsonNode data, Long occupation) {
        String region = (String) row.get("region");
        var score = data.path("demandScore");
        var count = data.path("openJobPostingsCount");
        var date = row.get("observed_on") instanceof java.sql.Date sqlDate ? sqlDate.toLocalDate() : row.get("observed_on");
        var today = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
        var window = data.path("observationWindowDays");
        if (!sampledEnabled || verifiedSampleScope.isBlank() || !verifiedSampleScope.equals(row.get("external_id"))
                || occupation == null || region == null || !REGIONS.contains(region)
                || !(date instanceof java.time.LocalDate observed) || observed.isAfter(today) || observed.isBefore(today.minusDays(2))
                || !techJobsSource(row.get("source_url")) || !data.path("sampled").asBoolean(false)
                || !window.isIntegralNumber() || window.asInt() < 1 || window.asInt() > 90
                || !data.path("providerResultCount").isIntegralNumber() || data.path("providerResultCount").asInt() < count.asInt()
                || !data.path("matchedIdsDigest").asText().matches("[a-f0-9]{64}")
                || !score.isNumber() || score.decimalValue().compareTo(BigDecimal.ZERO) < 0
                || score.decimalValue().compareTo(BigDecimal.valueOf(100)) > 0
                || !count.isIntegralNumber() || !count.canConvertToInt() || count.intValue() < 0
                || !data.path("referenceCount").isIntegralNumber() || data.path("referenceCount").asInt() <= 0) {
            return result(id, row, data, "REJECTED", "Mẫu chưa được bật hoặc thiếu chỉ số trong phạm vi hợp lệ", "", null);
        }
        if (score.decimalValue().compareTo(SampleMetrics.score(count.intValue(), data.path("referenceCount").asInt())) != 0)
            return result(id, row, data, "REJECTED", "Điểm mẫu không khớp phương pháp đã công bố", "", null);
        String sampleRegion = "TECHJOBS_" + region;
        boolean occupied = Boolean.TRUE.equals(db.queryForObject("""
                select exists(select 1 from market_demand_indicators where occupation_id=? and region=? and snapshot_date=?)
                """, Boolean.class, occupation, sampleRegion, row.get("observed_on")));
        boolean differentScope = Boolean.TRUE.equals(db.queryForObject("""
                select exists (
                    select 1 from data_publication_items i join data_publications p on p.id=i.publication_id
                    join data_sync_observations o on o.id=i.observation_id
                    where p.rolled_back_at is null and i.target_kind='SAMPLED_LMI'
                      and o.occupation_id=? and o.region=? and o.external_id<>?
                )
                """, Boolean.class, occupation, region, row.get("external_id")));
        return result(id, row, data, occupied || differentScope ? "CONFLICT" : "INSERTED",
                occupied || differentScope ? "Trùng ngày hoặc khác truy vấn/mốc tham chiếu của chuỗi hiện hữu"
                        : "Thêm quan sát vào chuỗi TechJobs riêng", sampleRegion, score.decimalValue());
    }

    private Long binding(String provider, String kind, String externalId) {
        var ids = db.queryForList("""
                select distinct i.target_id from data_publication_items i join data_publications p on p.id=i.publication_id
                  join data_sync_observations o on o.id=i.observation_id
                where p.rolled_back_at is null and o.provider=? and i.target_kind=? and o.external_id=?
                  and ((i.target_kind='OCCUPATION' and o.occupation_id=i.target_id)
                    or (i.target_kind='SKILL' and o.skill_id=i.target_id))
                """, Long.class, provider, kind, externalId);
        if (ids.size() > 1) throw conflict("Ánh xạ nguồn không nhất quán");
        return ids.isEmpty() ? null : ids.get(0);
    }

    private Map<String, Object> activeItem(long id) {
        var rows = db.queryForList("""
                select i.target_id,i.publication_id,i.published_row::text as row_image
                from data_publication_items i join data_publications p on p.id=i.publication_id
                where i.observation_id=? and p.rolled_back_at is null
                """, id);
        return rows.isEmpty() ? null : rows.get(0);
    }

    private void apply(long publication, Plan plan) {
        Item item = plan.item();
        Map<String, Object> row = plan.row();
        Long target;
        String snapshot = null;
        switch (item.kind()) {
            case "OCCUPATION", "SKILL" -> {
                if (binding(item.provider(), item.kind(), item.externalId()) != null)
                    throw conflict("Ánh xạ đã được xuất bản trong cùng lô");
                target = "OCCUPATION".equals(item.kind()) ? (Long) row.get("occupation_id") : (Long) row.get("skill_id");
                String parent = "OCCUPATION".equals(item.kind()) ? "occupations" : "skills";
                if (snapshot(parent, target, true) == null) throw conflict("Bản ghi danh mục không còn tồn tại");
            }
            case "OCCUPATION_SKILL" -> {
                if (plan.revision() != null) {
                    Revision revision = plan.revision();
                    target = revision.target();
                    if (!revision.before().equals(snapshot("occupation_skills", target, true)))
                        throw conflict("Liên kết đã thay đổi trong khi xuất bản");
                    db.update("update occupation_skills set importance_weight=?,updated_at=clock_timestamp() where id=?", item.value(), target);
                    snapshot = snapshot("occupation_skills", target, false);
                    break;
                }
                var inserted = db.queryForList("""
                        insert into occupation_skills(occupation_id,skill_id,importance_weight,is_required)
                        values(?,?,?,false) on conflict(occupation_id,skill_id) do nothing returning id
                        """, Long.class, row.get("occupation_id"), row.get("skill_id"), item.value());
                if (inserted.isEmpty()) throw conflict("Liên kết đã thay đổi trong khi xuất bản");
                target = inserted.get(0);
                snapshot = snapshot("occupation_skills", target, false);
            }
            case "SAMPLED_LMI" -> {
                // Kiểm tra lại cả những quan sát khác phạm vi vừa thêm trong cùng lô.
                if (!"INSERTED".equals(sample(item.id(), row, plan.payload(), (Long) row.get("occupation_id")).item().outcome()))
                    throw conflict("Chuỗi mẫu đã thay đổi trong khi xuất bản");
                BigDecimal growth = (BigDecimal) row.get("growth_rate_pct");
                if (growth != null && growth.abs().compareTo(new BigDecimal("999.99")) > 0) growth = null;
                var inserted = db.queryForList("""
                        insert into market_demand_indicators(occupation_id,region,snapshot_date,demand_score,
                            open_job_postings_count,growth_rate_pct,source_observation_id,data_origin,sample_window_days)
                        values(?,?,?,?,?,?,?,'SAMPLE',?) on conflict(occupation_id,region,snapshot_date) do nothing returning id
                        """, Long.class, row.get("occupation_id"), item.target(), row.get("observed_on"), item.value(),
                        plan.payload().path("openJobPostingsCount").intValue(), growth, item.id(), plan.payload().path("observationWindowDays").intValue());
                if (inserted.isEmpty()) throw conflict("Ngày quan sát đã thay đổi trong khi xuất bản");
                target = inserted.get(0);
                snapshot = snapshot("market_demand_indicators", target, false);
            }
            default -> throw conflict("Loại quan sát chưa hỗ trợ");
        }
        db.update("""
                insert into data_publication_items(publication_id, observation_id,target_kind,target_id,published_row,
                    previous_row,previous_publication_id)
                values(?,?,?,?,cast(? as jsonb),cast(? as jsonb),?)
                """, publication, item.id(), item.kind(), target, snapshot, plan.revision() == null ? null : plan.revision().before(),
                plan.revision() == null ? null : plan.revision().publication());
    }

    @Transactional
    void rollback(long id, AuthenticatedUser actor) {
        lock();
        var rows = db.queryForList("select rolled_back_at from data_publications where id=? for update", id);
        if (rows.isEmpty()) throw invalid("Không tìm thấy lượt xuất bản");
        if (rows.get(0).get("rolled_back_at") != null) return;
        var items = db.queryForList("""
                select target_kind,target_id,published_row::text as row_image,previous_row::text as before_image
                from data_publication_items where publication_id=? order by observation_id desc
                """, id);
        for (var item : items) {
            String kind = (String) item.get("target_kind");
            long target = (Long) item.get("target_id");
            String table = switch (kind) {
                case "OCCUPATION_SKILL" -> "occupation_skills";
                case "SAMPLED_LMI" -> "market_demand_indicators";
                default -> null;
            };
            if (table == null) {
                if (hasAliasDependents(kind, target, id))
                    throw conflict("Hoàn tác các liên kết phụ thuộc vào ánh xạ này trước");
                continue;
            }
            if (!java.util.Objects.equals(item.get("row_image"), snapshot(table, target, true)))
                throw conflict("Bản ghi đã được chỉnh sửa hoặc xóa sau khi xuất bản");
            if (item.get("before_image") == null) {
                db.update("delete from " + table + " where id=?", target);
            } else {
                db.update("""
                        update occupation_skills t set importance_weight=b.importance_weight,updated_at=b.updated_at
                        from jsonb_populate_record(null::occupation_skills, cast(? as jsonb)) b where t.id=?
                        """, item.get("before_image"), target);
            }
        }
        db.update("update data_publications set rolled_back_at=current_timestamp,rollback_actor_id=? where id=?", actor.userId(), id);
        audit.record(actor.userId(), actor.email(), "DATA_PUBLICATION_ROLLED_BACK", "DATA_PUBLICATION", id,
                "Đã hoàn tác lượt xuất bản");
    }

    private boolean hasAliasDependents(String kind, long target, long publication) {
        String field = "OCCUPATION".equals(kind) ? "occupation_id" : "skill_id";
        return Boolean.TRUE.equals(db.queryForObject("""
                select exists(select 1 from data_publication_items i join data_publications p on p.id=i.publication_id
                    join data_sync_observations o on o.id=i.observation_id
                    where p.id<>? and p.rolled_back_at is null and i.target_kind='OCCUPATION_SKILL' and o.%s=?)
                """.formatted(field), Boolean.class, publication, target));
    }

    private String snapshot(String table, long target, boolean locking) {
        var rows = db.queryForList("select to_jsonb(t)::text from " + table + " t where id=?" + (locking ? " for update" : ""),
                String.class, target);
        return rows.isEmpty() ? null : rows.get(0);
    }

    List<Map<String, Object>> history() {
        return db.queryForList("""
                select p.id,p.evidence,p.actor_label,p.published_at,p.rolled_back_at,p.rollback_actor_id,
                    count(i.observation_id) as item_count,
                    coalesce(bool_or(l.status='FAILED' or (i.target_kind='SAMPLED_LMI'
                        and o.observed_on < (current_timestamp at time zone 'Asia/Ho_Chi_Minh')::date - 2)), false) as source_stale
                from data_publications p left join data_publication_items i on i.publication_id=p.id
                    left join data_sync_observations o on o.id=i.observation_id
                    left join lateral (select r.status from data_sync_runs r where r.provider=o.provider
                        order by r.id desc limit 1) l on true
                group by p.id order by p.id desc limit 20
                """);
    }

    List<Map<String, Object>> historyItems(long id) {
        return db.queryForList("""
                select i.target_kind,i.target_id,o.id as observation_id,o.provider,o.external_id,
                    o.source_version,o.source_url,o.collected_at,o.observed_on,o.region,
                    i.previous_publication_id
                from data_publication_items i join data_sync_observations o on o.id=i.observation_id
                where i.publication_id=? order by o.id
                """, id);
    }

    @Transactional
    int bulkApprove(List<Long> ids, String actor, DataSyncService sync) {
        ids = validIds(ids);
        lock();
        for (long id : ids) {
            var rows = db.queryForList("select *,payload::text as payload_text from data_sync_observations where id=? for update", id);
            if (rows.isEmpty() || !"PENDING".equals(rows.get(0).get("status")))
                throw conflict("Chỉ duyệt theo lô các quan sát đang chờ");
            var row = rows.get(0);
            String kind = (String) row.get("kind");
            String provider = (String) row.get("provider");
            String key = (String) row.get("external_id");
            Long occupation = "OCCUPATION".equals(kind) ? binding(provider, kind, key) : null;
            Long skill = "SKILL".equals(kind) ? binding(provider, kind, key) : null;
            if ("OCCUPATION_SKILL".equals(kind)) {
                String[] parts = key.split(":", 2);
                if (parts.length != 2) throw conflict("Mã liên kết không hợp lệ");
                occupation = binding(provider, "OCCUPATION", parts[0]);
                skill = binding(provider, "SKILL", parts[1]);
            }
            if (!"ONET".equals(provider) || (occupation == null && skill == null)
                    || !sync.review(id, true, occupation, skill, actor))
                throw conflict("Quan sát thiếu ánh xạ đã xác nhận, cần duyệt riêng");
        }
        return ids.size();
    }

    @Transactional
    int bulkReject(List<Long> ids, AuthenticatedUser actor, DataSyncService sync) {
        List<Long> ordered = validIds(ids);
        for (long id : ordered) {
            if (!sync.review(id, false, null, null, actor.email())) {
                throw conflict("Chỉ từ chối theo lô các quan sát đang chờ. Toàn bộ lô được giữ nguyên.");
            }
            audit.record(actor.userId(), actor.email(), "DATA_SYNC_OBSERVATION_REJECTED",
                    "DATA_SYNC_OBSERVATION", id, "Từ chối quan sát trong lô");
        }
        return ordered.size();
    }

    private static Plan result(long id, Map<String, Object> row, JsonNode payload, String outcome,
                               String reason, String target, BigDecimal value) {
        return new Plan(new Item(id, (String) row.get("provider"), (String) row.get("kind"), (String) row.get("external_id"),
                (String) row.get("source_version"), outcome, reason, target, value), row, payload,
                row.get("occupation_id") + "/" + row.get("skill_id") + "/" + row.get("reviewed_at") + "/" + payload, null);
    }

    private Preview previewOf(List<Plan> plans) {
        var items = plans.stream().map(Plan::item).toList();
        String revision = plans.stream().map(p -> p.item() + "|" + p.fingerprint()).collect(java.util.stream.Collectors.joining("\n"));
        try {
            String token = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(revision.getBytes(StandardCharsets.UTF_8)));
            return new Preview(enabled, token, count(items, "INSERTED"), count(items, "UPDATED"), count(items, "UNCHANGED"),
                    count(items, "CONFLICT"), count(items, "REJECTED"), items);
        } catch (java.security.NoSuchAlgorithmException error) { throw new IllegalStateException(error); }
    }

    private static long count(List<Item> items, String outcome) {
        return items.stream().filter(item -> outcome.equals(item.outcome())).count();
    }

    private static boolean changesData(Item item) {
        return "INSERTED".equals(item.outcome()) || "UPDATED".equals(item.outcome());
    }

    private static boolean techJobsSource(Object value) {
        if (!(value instanceof String url)) return false;
        try {
            var uri = java.net.URI.create(url);
            return "https".equals(uri.getScheme()) && "techjobs.vn".equals(uri.getRawAuthority())
                    && "/api/v1/jobs".equals(uri.getPath());
        } catch (IllegalArgumentException error) {
            return false;
        }
    }

    private static boolean newerVersion(String next, String previous) {
        String release = "[0-9]{1,4}\\.[0-9]{1,4}";
        if (next == null || previous == null || !next.matches(release) || !previous.matches(release)) return false;
        String[] a = next.split("\\.");
        String[] b = previous.split("\\.");
        int major = Integer.compare(Integer.parseInt(a[0]), Integer.parseInt(b[0]));
        return major > 0 || (major == 0 && Integer.parseInt(a[1]) > Integer.parseInt(b[1]));
    }

    private static List<Long> validIds(List<Long> ids) {
        if (ids == null || ids.isEmpty() || ids.size() > 50 || ids.stream().anyMatch(id -> id == null || id < 1)
                || ids.stream().distinct().count() != ids.size()) throw invalid("Chọn từ 1 đến 50 ID quan sát khác nhau");
        return ids.stream().sorted().toList();
    }

    private static ApiException invalid(String message) { return new ApiException(HttpStatus.BAD_REQUEST, "PUBLICATION_INVALID", message); }
    private static ApiException conflict(String message) { return new ApiException(HttpStatus.CONFLICT, "PUBLICATION_CONFLICT", message); }
}
