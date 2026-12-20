package com.cnpm.careerrecommendation.module.ingestion;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.*;

class ProviderHttpTest {
    @Test
    void respectsRetryAfterAndDoesNotTryAnotherRequestDuringCooldown() throws Exception {
        var count = new AtomicInteger();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", request -> {
            count.incrementAndGet();
            try (request) {
                request.getResponseHeaders().set("Retry-After", "60");
                request.sendResponseHeaders(429, -1);
            }
        });
        server.start();
        try {
            var client = new ProviderHttp();
            URI uri = URI.create("http://127.0.0.1:" + server.getAddress().getPort() + "/");
            assertThatThrownBy(() -> client.get(uri, "", 1024)).isInstanceOf(IOException.class).hasMessageContaining("429");
            assertThatThrownBy(() -> client.get(uri, "", 1024)).isInstanceOf(IOException.class).hasMessageContaining("tạm ngừng");
            assertThat(count.get()).isEqualTo(1);
        } finally { server.stop(0); }
    }

    @Test
    void retriesTransientFailureAndReturnsOnlySuccessfulBody() throws Exception {
        var count = new AtomicInteger();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", request -> {
            try (request) {
                if (count.incrementAndGet() == 1) request.sendResponseHeaders(503, -1);
                else {
                    request.sendResponseHeaders(200, 2);
                    request.getResponseBody().write(new byte[] {1, 2});
                }
            }
        });
        server.start();
        try {
            URI uri = URI.create("http://127.0.0.1:" + server.getAddress().getPort() + "/");
            assertThat(new ProviderHttp().get(uri, "", 1024)).containsExactly(1, 2);
            assertThat(count.get()).isEqualTo(2);
        } finally { server.stop(0); }
    }
}
