package com.cnpm.careerrecommendation.module.ingestion;

import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.module.admin.audit.AdminAuditService;
import com.cnpm.careerrecommendation.module.admin.audit.AdminAuditService.Outcome;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PreDestroy;
import java.sql.PreparedStatement;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.scheduling.support.CronExpression;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class DataSyncService {
    private static final long LOCK = 214_120_008L;
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
    private final JdbcTemplate db;
    private final TransactionTemplate transaction;
    private final ObjectMapper json;
    private final AdminAuditService audit;
    private final List<SyncProvider> providers;
    private final boolean enabled;
    private final String cron;
    private final AtomicBoolean submitted = new AtomicBoolean();
    private final java.util.concurrent.ExecutorService worker = Executors.newSingleThreadExecutor();

    DataSyncService(JdbcTemplate db, TransactionTemplate transaction, ObjectMapper json,
                    List<SyncProvider> providers,
                    @Value("${CAREERREC_DATA_SYNC_ENABLED:false}") boolean enabled,
                    @Value("${CAREERREC_DATA_SYNC_CRON:-}") String cron, AdminAuditService audit) {
        this.db = db;
        this.transaction = transaction;
        this.json = json;
        this.providers = providers.stream().sorted(Comparator.comparingInt(SyncProvider::priority)).toList();
        this.enabled = enabled;
        this.cron = cron;
        this.audit = audit;
    }

    @PreDestroy
    void stop() { worker.shutdownNow(); }

    @Scheduled(cron = "${CAREERREC_DATA_SYNC_CRON:-}", zone = "Asia/Ho_Chi_Minh", scheduler = "dataSyncScheduler")
    void scheduled() {
        if (enabled && schedule() == null) submit(null, "Lịch tự động");
    }

    record Schedule(boolean enabled, String expression, Instant nextRun) {}

    Schedule schedule() {
        return db.query("select enabled, expression, next_run from data_sync_schedule where id=1",
                (rs, n) -> new Schedule(rs.getBoolean("enabled"), rs.getString("expression"),
                        rs.getTimestamp("next_run") == null ? null : rs.getTimestamp("next_run").toInstant()))
                .stream().findFirst().orElse(null);
    }

    Schedule saveSchedule(boolean active, String expression, AuthenticatedUser actor) {
        String value = expression == null ? "" : expression.strip();
        ZonedDateTime next;
        try {
            if (value.length() > 120 || !value.matches("0\\s+.*")) throw new IllegalArgumentException();
            next = CronExpression.parse(value).next(ZonedDateTime.now(VIETNAM));
            if (next == null) throw new IllegalArgumentException();
        } catch (IllegalArgumentException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "DATA_SYNC_INVALID_SCHEDULE",
                    "Cần cron sáu trường hợp lệ, với trường giây bằng 0.");
        }
        Instant instant = active ? next.toInstant() : null;
        return transaction.execute(tx -> {
            db.update("""
                    insert into data_sync_schedule(id,enabled,expression,next_run) values(1,?,?,?)
                    on conflict(id) do update set enabled=excluded.enabled,
                        expression=excluded.expression,next_run=excluded.next_run
                    """, active, value, instant == null ? null : java.sql.Timestamp.from(instant));
            audit.record(actor.userId(), actor.email(), "DATA_SYNC_SCHEDULE_CHANGED", "DATA_SYNC_SCHEDULE", 1L,
                    active ? "Đã bật lịch đồng bộ" : "Đã tắt lịch đồng bộ");
            return new Schedule(active, value, instant);
        });
    }

    @Scheduled(fixedDelay = 5000, scheduler = "dataSyncScheduler")
    void pollSchedule() {
        if (!enabled || providers.stream().noneMatch(SyncProvider::enabled)) return;
        var current = schedule();
        var now = ZonedDateTime.now(VIETNAM);
        if (current == null || !current.enabled() || current.nextRun().isAfter(now.toInstant())) return;
        var next = CronExpression.parse(current.expression()).next(now);
        if (next == null) return;
        if (db.update("""
                update data_sync_schedule set next_run=? where id=1 and enabled
                    and next_run=? and expression=?
                """, java.sql.Timestamp.from(next.toInstant()), java.sql.Timestamp.from(current.nextRun()),
                current.expression()) == 1) submit(null, "Lịch tự động");
    }

    boolean cancel(long id, AuthenticatedUser actor) {
        return Boolean.TRUE.equals(transaction.execute(tx -> {
            if (db.update("""
                    update data_sync_runs set status='CANCEL_REQUESTED',cancel_actor_id=?,cancel_actor=?
                    where id=? and status='RUNNING'
                    """, actor.userId(), actor.email(), id) != 1) return false;
            audit.record(actor.userId(), actor.email(), "DATA_SYNC_CANCEL_REQUESTED", "DATA_SYNC_RUN", id,
                    "Yêu cầu hủy lượt đồng bộ");
            return true;
        }));
    }

    private static final class CancelledRun extends RuntimeException {}

    private void checkCancelled(long id) {
        if ("CANCEL_REQUESTED".equals(db.queryForObject(
                "select status from data_sync_runs where id=?", String.class, id))) throw new CancelledRun();
    }

    boolean submit(String name, String actor) {
        return submit(name, actor, null);
    }

    boolean submit(String name, AuthenticatedUser actor) {
        return submit(name, actor.email(), actor.userId());
    }

    private boolean submit(String name, String actor, Long actorId) {
        var selected = providers.stream().filter(SyncProvider::enabled)
                .filter(provider -> name == null || provider.name().equals(name)).toList();
        if (!enabled || selected.isEmpty() || !submitted.compareAndSet(false, true)) return false;
        try {
            worker.execute(() -> {
                try { execute(selected, actor, actorId); }
                catch (RuntimeException error) {
                    org.slf4j.LoggerFactory.getLogger(DataSyncService.class)
                            .error("Không thể thực thi đồng bộ dữ liệu ({})", error.getClass().getSimpleName());
                } finally { submitted.set(false); }
            });
            return true;
        } catch (java.util.concurrent.RejectedExecutionException error) {
            submitted.set(false);
            return false;
        }
    }

    private void execute(List<SyncProvider> selected, String actor, Long actorId) {
        db.execute((ConnectionCallback<Void>) connection -> {
            try (PreparedStatement lock = connection.prepareStatement("select pg_try_advisory_lock(?)")) {
                lock.setLong(1, LOCK);
                try (var result = lock.executeQuery()) {
                    result.next();
                    if (!result.getBoolean(1)) return null;
                }
            }
            try {
                transaction.executeWithoutResult(tx -> {
                    var abandoned = db.queryForList("""
                            update data_sync_runs set status='CANCELLED',finished_at=current_timestamp,
                                detail='Yêu cầu hủy đã được chốt sau khi lượt trước gián đoạn'
                            where status='CANCEL_REQUESTED' returning id,cancel_actor_id,cancel_actor
                            """);
                    for (var request : abandoned) {
                        audit.recordOutcome(((Number) request.get("cancel_actor_id")).longValue(),
                                (String) request.get("cancel_actor"), "DATA_SYNC_CANCELLED", "DATA_SYNC_RUN",
                                request.get("id"), "Đã chốt hủy sau khi lượt trước gián đoạn", Outcome.CANCELLED);
                    }
                    db.update("""
                        update data_sync_runs set status='FAILED', finished_at=current_timestamp,
                            detail='Phiên trước bị gián đoạn'
                        where status='RUNNING'
                        """);
                });
                var completedScopes = new HashSet<String>();
                for (SyncProvider provider : selected) {
                    if (Thread.currentThread().isInterrupted()) break;
                    try {
                        if (!completedScopes.contains(provider.compatibleScope()) && run(provider, actor, actorId))
                            completedScopes.add(provider.compatibleScope());
                    } catch (CancelledRun cancellation) {
                        break;
                    }
                }
            } finally {
                try (PreparedStatement unlock = connection.prepareStatement("select pg_advisory_unlock(?)")) {
                    unlock.setLong(1, LOCK);
                    unlock.execute();
                }
            }
            return null;
        });
    }

    private boolean run(SyncProvider provider, String actor, Long actorId) {
        long auditActorId = actorId == null ? 0L : actorId;
        Long id = transaction.execute(status -> {
            Long runId = db.queryForObject("""
                    insert into data_sync_runs(provider,status,requested_by) values(?,'RUNNING',?) returning id
                    """, Long.class, provider.name(), actor);
            if (audit != null)
                audit.record(auditActorId, actor, "DATA_SYNC_STARTED", "DATA_SYNC_RUN", runId,
                        "Bắt đầu thu thập dữ liệu từ " + provider.name());
            return runId;
        });
        try {
            checkCancelled(id);
            var batch = provider.collectBatch();
            var observations = batch.observations();
            if (observations.isEmpty()) throw new java.io.IOException("Nguồn không trả quan sát có thể duyệt");
            transaction.executeWithoutResult(status -> {
                int inserted = 0;
                int duplicate = 0;
                int rejected = 0;
                var confirmed = db.query("""
                        select distinct on (kind,external_id) kind,external_id,occupation_id,skill_id
                        from data_sync_observations where provider=? and status='APPROVED'
                        order by kind,external_id,reviewed_at desc,id desc
                        """, rs -> {
                    var mappings = new java.util.HashMap<String, Mapping>();
                    while (rs.next()) mappings.put(rs.getString("kind") + ":" + rs.getString("external_id"),
                            new Mapping(rs.getObject("occupation_id", Long.class), rs.getObject("skill_id", Long.class)));
                    return mappings;
                }, provider.name());
                for (var item : observations) {
                    if ((inserted + duplicate + rejected) % 100 == 0) checkCancelled(id);
                    String payload = encode(item.payload());
                    Mapping mapping = suggestedMapping(item, confirmed);
                    int count = db.update("""
                            insert into data_sync_observations(run_id,provider,kind,source_url,external_id,
                               source_version,observed_on,region,occupation_id,skill_id,payload)
                            values(?,?,?,?,?,?,?,?,?,?,cast(? as jsonb))
                            on conflict(provider,kind,external_id,source_version) do nothing
                            """, id, provider.name(), item.kind(), item.source().toString(), item.externalId(),
                            item.version(), item.observedOn(), item.region(), mapping.occupation(), mapping.skill(), payload);
                    if (count == 1) inserted++;
                    else {
                        Boolean same = db.queryForObject("""
                                select payload=cast(? as jsonb)
                                from data_sync_observations where provider=? and kind=? and external_id=? and source_version=?
                                """, Boolean.class, payload, provider.name(), item.kind(), item.externalId(), item.version());
                        if (Boolean.TRUE.equals(same)) duplicate++;
                        else rejected++;
                    }
                }
                int completed = db.update("""
                        update data_sync_runs set status='SUCCESS',finished_at=current_timestamp,
                          inserted_count=?,duplicate_count=?,rejected_count=?,
                          detail=case when ?>0 then 'Xung đột cùng phiên bản; giữ bản ghi đã lưu' else ? end
                        where id=? and status='RUNNING'
                        """, inserted, duplicate, rejected, rejected, batch.fallbackNote(), id);
                if (completed != 1) throw new CancelledRun();
                if (audit != null) audit.record(auditActorId, actor, "DATA_SYNC_SUCCEEDED", "DATA_SYNC_RUN", id,
                        "Đồng bộ hoàn tất");
            });
            return true;
        } catch (Exception error) {
            if (error instanceof InterruptedException) Thread.currentThread().interrupt();
            String detail = error instanceof java.io.IOException && error.getClass() == java.io.IOException.class
                    ? error.getMessage() : "Lượt đồng bộ thất bại; dữ liệu nguồn đã lưu được giữ nguyên";
            boolean cancelled = Boolean.TRUE.equals(transaction.execute(tx -> {
                db.queryForObject("select status from data_sync_runs where id=? for update", String.class, id);
                if (db.update("""
                        update data_sync_runs set status='CANCELLED',finished_at=current_timestamp,
                            detail='Đã hủy; không ghi dữ liệu của lượt này'
                        where id=? and status='CANCEL_REQUESTED'
                        """, id) == 1) {
                    var request = db.queryForMap("select cancel_actor_id,cancel_actor from data_sync_runs where id=?", id);
                    audit.recordOutcome(((Number) request.get("cancel_actor_id")).longValue(), (String) request.get("cancel_actor"),
                            "DATA_SYNC_CANCELLED", "DATA_SYNC_RUN", id, "Đã hủy lượt đồng bộ", Outcome.CANCELLED);
                    return true;
                }
                db.update("update data_sync_runs set status='FAILED',finished_at=current_timestamp,detail=? where id=? and status='RUNNING'",
                        detail, id);
                if (audit != null) audit.recordOutcome(auditActorId, actor, "DATA_SYNC_FAILED", "DATA_SYNC_RUN", id,
                        "Đồng bộ thất bại; dữ liệu được giữ nguyên", Outcome.FAILED);
                return false;
            }));
            if (cancelled) throw new CancelledRun();
            return false;
        }
    }

    record Mapping(Long occupation, Long skill) {}
    static Mapping suggestedMapping(SyncProvider.Observation item, Map<String, Mapping> confirmed) {
        if (item.occupationId() != null) return new Mapping(item.occupationId(), null);
        Mapping existing = confirmed.get(item.kind() + ":" + item.externalId());
        if (existing != null) return existing;
        if ("OCCUPATION_SKILL".equals(item.kind())) {
            Mapping occupation = confirmed.get("OCCUPATION:" + item.payload().get("occupationCode"));
            Mapping skill = confirmed.get("SKILL:" + item.payload().get("skillCode"));
            return new Mapping(occupation == null ? null : occupation.occupation(), skill == null ? null : skill.skill());
        }
        return new Mapping(null, null);
    }

    private String encode(Map<String, Object> payload) {
        try { return json.writeValueAsString(payload); }
        catch (JsonProcessingException error) { throw new IllegalArgumentException("Không mã hóa được quan sát", error); }
    }

    public record ProviderView(String name, boolean enabled, int priority, String status, Instant lastSuccess) {}
    public record Overview(boolean enabled, boolean busy, String cron, Instant nextRun,
                           List<ProviderView> providers, List<Map<String, Object>> runs, Schedule schedule) {}

    Overview overview() {
        var views = providers.stream().map(provider -> {
            var last = db.queryForList("select status from data_sync_runs where provider=? order by id desc limit 1", String.class, provider.name());
            var lastSuccess = db.queryForObject("select max(finished_at) from data_sync_runs where provider=? and status='SUCCESS'",
                    java.sql.Timestamp.class, provider.name());
            boolean active = enabled && provider.enabled();
            return new ProviderView(provider.name(), active, provider.priority(), !active ? "DISABLED"
                    : last.isEmpty() ? "UNVERIFIED" : last.get(0), lastSuccess == null ? null : lastSuccess.toInstant());
        }).toList();
        var configured = schedule();
        Instant next = null;
        boolean canRun = enabled && providers.stream().anyMatch(SyncProvider::enabled);
        if (canRun && configured != null) next = configured.nextRun();
        if (canRun && configured == null && !"-".equals(cron)) {
            var time = CronExpression.parse(cron).next(java.time.ZonedDateTime.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh")));
            if (time != null) next = time.toInstant();
        }
        return new Overview(enabled, submitted.get() || Boolean.TRUE.equals(db.queryForObject(
                "select exists(select 1 from data_sync_runs where status in ('RUNNING','CANCEL_REQUESTED') and started_at > now() - interval '1 day')", Boolean.class)),
                configured == null ? cron : configured.expression(), next, views,
                db.queryForList("""
                        select id,provider,status,requested_by,started_at,finished_at,inserted_count,
                           duplicate_count,rejected_count,detail from data_sync_runs order by id desc limit 20
                        """), configured);
    }

    List<Map<String, Object>> observations(String status, long before) {
        return db.queryForList("""
                select id, run_id, provider, kind, source_url, external_id, source_version, collected_at,
                       observed_on, region, occupation_id, skill_id, payload::text as payload, status,
                       reviewed_by, reviewed_at, growth_rate_pct
                from data_sync_observations where status=? and id<? order by id desc limit 50
                """, status, before);
    }

    record ObservationPage(List<Map<String, Object>> items, Long nextBefore) {}

    public record ObservationSummary(long total, long pending, long approved, long rejected, long published) {}

    ObservationSummary observationSummary() {
        var row = db.queryForMap("""
                select count(*) as total,
                       count(*) filter (where status='PENDING') as pending,
                       count(*) filter (where status='APPROVED') as approved,
                       count(*) filter (where status='REJECTED') as rejected,
                       count(*) filter (where status='APPROVED' and exists (
                           select 1 from data_publication_items item where item.observation_id=o.id
                       )) as published
                from data_sync_observations o
                """);
        return new ObservationSummary(((Number) row.get("total")).longValue(),
                ((Number) row.get("pending")).longValue(), ((Number) row.get("approved")).longValue(),
                ((Number) row.get("rejected")).longValue(), ((Number) row.get("published")).longValue());
    }

    ObservationPage observationPage(String status, long before, String provider, String kind, String query) {
        StringBuilder sql = new StringBuilder("""
                select o.id, o.run_id, o.provider, o.kind, o.source_url, o.external_id, o.source_version,
                       o.collected_at, o.observed_on, o.region, o.occupation_id, o.skill_id,
                       o.payload::text as payload, o.status, o.reviewed_by, o.reviewed_at, o.growth_rate_pct,
                       occupation.code as occupation_code, occupation.title as occupation_title,
                       skill.code as skill_code, skill.name as skill_name,
                       coalesce(o.payload->>'title', o.payload->>'name', o.payload->>'query',
                                concat_ws(' / ', occupation.title, skill.name)) as source_name
                from data_sync_observations o
                left join occupations occupation on occupation.id=o.occupation_id
                left join skills skill on skill.id=o.skill_id
                where o.status=? and o.id<?
                """);
        List<Object> args = new java.util.ArrayList<>(List.of(status, before));
        if (!provider.isEmpty()) {
            sql.append(" and o.provider=?");
            args.add(provider);
        }
        if (!kind.isEmpty()) {
            sql.append(" and o.kind=?");
            args.add(kind);
        }
        if (!query.isEmpty()) {
            sql.append("""
                     and strpos(lower(normalize(concat_ws(' ', o.id::text, o.external_id, o.payload->>'title',
                         o.payload->>'name', o.payload->>'query', o.payload->>'titleAliases',
                         o.payload->>'occupationCode', o.payload->>'skillCode',
                         occupation.code, occupation.title, skill.code, skill.name)) collate "und-x-icu"),
                         lower(normalize(?) collate "und-x-icu")) > 0
                    """);
            args.add(query);
        }
        // Đọc thêm một hàng để nhận biết đúng trang cuối, kể cả khi trang có đủ 50 bản ghi.
        var rows = db.queryForList(sql.append(" order by o.id desc limit 51").toString(), args.toArray());
        if (rows.size() <= 50) return new ObservationPage(rows, null);
        return new ObservationPage(rows.subList(0, 50), ((Number) rows.get(49).get("id")).longValue());
    }

    boolean review(long id, boolean approved, Long occupationId, Long skillId, String actor) {
        return Boolean.TRUE.equals(transaction.execute(tx -> {
            var rows = db.queryForList("select * from data_sync_observations where id=? and status='PENDING' for update", id);
            if (rows.isEmpty()) return false;
            Map<String, Object> row = rows.get(0);
            String kind = (String) row.get("kind");
            Long mappedOccupation = occupationId != null ? occupationId : (Long) row.get("occupation_id");
            if (approved && ((List.of("OCCUPATION", "OCCUPATION_SKILL", "SAMPLED_LMI").contains(kind) && mappedOccupation == null)
                    || (List.of("SKILL", "OCCUPATION_SKILL").contains(kind) && skillId == null))) return false;
            if ("SAMPLED_LMI".equals(kind) && !java.util.Objects.equals(mappedOccupation, row.get("occupation_id"))) return false;
            if (approved && (!existsOccupation(mappedOccupation) || !existsSkill(skillId))) return false;
            java.math.BigDecimal growth = approved && "SAMPLED_LMI".equals(kind) ? sampleGrowth(id) : null;
            return db.update("""
                    update data_sync_observations set status=?,occupation_id=?,skill_id=?,reviewed_by=?,
                        reviewed_at=current_timestamp,growth_rate_pct=?
                    where id=? and status='PENDING'
                    """, approved ? "APPROVED" : "REJECTED", approved ? mappedOccupation : row.get("occupation_id"),
                    approved ? skillId : null, actor, growth, id) == 1;
        }));
    }

    private java.math.BigDecimal sampleGrowth(long id) {
        return db.queryForObject("""
                select (current.payload->>'openJobPostingsCount')::int as count,
                    (prior.payload->>'openJobPostingsCount')::int as previous
                from data_sync_observations current left join data_sync_observations prior
                  on prior.provider=current.provider and prior.kind=current.kind
                  and prior.external_id=current.external_id
                  and prior.observed_on=current.observed_on-(current.payload->>'observationWindowDays')::int
                  and prior.payload->>'observationWindowDays'=current.payload->>'observationWindowDays'
                  and prior.status='APPROVED'
                where current.id=?
                """, (rs, n) -> SampleMetrics.growth(rs.getInt("count"), rs.getObject("previous", Integer.class)), id);
    }

    private boolean existsOccupation(Long id) {
        return id == null || Boolean.TRUE.equals(db.queryForObject("select exists(select 1 from occupations where id=?)", Boolean.class, id));
    }

    private boolean existsSkill(Long id) {
        return id == null || Boolean.TRUE.equals(db.queryForObject("select exists(select 1 from skills where id=?)", Boolean.class, id));
    }
}
