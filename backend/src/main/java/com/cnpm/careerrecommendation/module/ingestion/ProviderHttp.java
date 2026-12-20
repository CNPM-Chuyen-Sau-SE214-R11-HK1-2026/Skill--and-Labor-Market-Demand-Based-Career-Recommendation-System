package com.cnpm.careerrecommendation.module.ingestion;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.ByteBuffer;
import java.time.Duration;
import java.time.Instant;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Flow;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.List;
import org.springframework.stereotype.Component;

@Component
class ProviderHttp {
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();
    private final ConcurrentHashMap<String, Gate> gates = new ConcurrentHashMap<>();

    byte[] get(URI uri, String token, int maxBytes) throws IOException, InterruptedException {
        Gate gate = gates.computeIfAbsent(uri.getHost(), ignored -> new Gate());
        synchronized (gate) {
            if (Instant.now().isBefore(gate.closedUntil)) throw new IOException("Nguồn đang tạm ngừng theo giới hạn truy cập");
            for (int attempt = 0; attempt < 3; attempt++) {
                long delay = Duration.between(Instant.now(), gate.nextRequest).toMillis();
                if (delay > 0) Thread.sleep(delay);
                gate.nextRequest = Instant.now().plusSeconds(1);
                int seconds = maxBytes > 1024 * 1024 ? 180 : 20;
                var builder = HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(seconds))
                        .header("User-Agent", "CareerRec-SE214/1.0").GET();
                if (!token.isBlank()) builder.header("Authorization", "Bearer " + token);
                HttpResponse<byte[]> response;
                try {
                    var task = client.sendAsync(builder.build(), responseInfo -> {
                        long length = responseInfo.headers().firstValueAsLong("Content-Length").orElse(0);
                        if (length > maxBytes) throw new IllegalArgumentException("Phản hồi vượt giới hạn dung lượng");
                        return new BoundedBody(maxBytes);
                    });
                    try { response = task.get(seconds, TimeUnit.SECONDS); }
                    catch (TimeoutException e) {
                        task.cancel(true);
                        throw new IOException("Hết thời gian tải dữ liệu nguồn");
                    } catch (ExecutionException e) {
                        throw new IOException("Không đọc được phản hồi nguồn");
                    } catch (InterruptedException e) {
                        task.cancel(true);
                        throw e;
                    }
                } catch (IOException e) {
                    if (attempt == 2) { gate.closedUntil = Instant.now().plusSeconds(60); throw e; }
                    Thread.sleep(1000L << attempt);
                    continue;
                }
                int code = response.statusCode();
                if (code == 200) {
                    if (response.body().length > maxBytes) throw new IOException("Phản hồi vượt giới hạn dung lượng");
                    return response.body();
                }
                if (code == 429 || response.headers().firstValue("Retry-After").isPresent()) {
                    gate.closedUntil = retryAfter(response.headers().firstValue("Retry-After").orElse("60"));
                    throw new IOException("Nguồn yêu cầu chờ (HTTP " + code + ")");
                }
                if (code < 500 || attempt == 2) {
                    if (code >= 500) gate.closedUntil = Instant.now().plusSeconds(60);
                    throw new IOException("Nguồn trả HTTP " + code);
                }
                Thread.sleep(1000L << attempt);
            }
        }
        throw new IOException("Không tải được dữ liệu nguồn");
    }

    private static Instant retryAfter(String value) {
        Instant now = Instant.now();
        try { return now.plusSeconds(Math.max(1, Long.parseLong(value))); }
        catch (RuntimeException ignored) {
            try {
                Instant parsed = ZonedDateTime.parse(value, DateTimeFormatter.RFC_1123_DATE_TIME).toInstant();
                return parsed.isAfter(now) ? parsed : now.plusSeconds(60);
            } catch (RuntimeException invalid) { return now.plusSeconds(60); }
        }
    }

    private static final class Gate {
        private Instant closedUntil = Instant.EPOCH;
        private Instant nextRequest = Instant.EPOCH;
    }

    private static final class BoundedBody implements HttpResponse.BodySubscriber<byte[]> {
        private final HttpResponse.BodySubscriber<byte[]> delegate = HttpResponse.BodySubscribers.ofByteArray();
        private final int limit;
        private long bytes;
        private Flow.Subscription subscription;

        BoundedBody(int limit) { this.limit = limit; }
        public java.util.concurrent.CompletionStage<byte[]> getBody() { return delegate.getBody(); }
        public void onSubscribe(Flow.Subscription value) { subscription = value; delegate.onSubscribe(value); }
        public void onNext(List<ByteBuffer> buffers) {
            for (ByteBuffer buffer : buffers) bytes += buffer.remaining();
            if (bytes > limit) {
                subscription.cancel();
                delegate.onError(new IOException("Phản hồi vượt giới hạn dung lượng"));
            } else delegate.onNext(buffers);
        }
        public void onError(Throwable error) { delegate.onError(error); }
        public void onComplete() { delegate.onComplete(); }
    }
}
