package com.cnpm.careerrecommendation.module.auth.service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;
import org.apache.pdfbox.Loader;

/** Run untrusted PDF parsing outside the web JVM. No document data goes to logs. */
final class CvPdfCheck {
    private CvPdfCheck() {}

    static boolean valid(byte[] data) throws IOException, InterruptedException {
        Path file = Files.createTempFile("cv-", ".pdf");
        try {
            Files.write(file, data);
            String classpath = System.getProperty("java.class.path");
            var command = new ArrayList<>(List.of(
                    Path.of(System.getProperty("java.home"), "bin", "java").toString(),
                    "-Xmx64m", "-XX:MaxMetaspaceSize=48m", "-XX:ActiveProcessorCount=1",
                    "-Djava.awt.headless=true", "-cp", classpath));
            // The executable Boot jar contains nested dependencies. Tests use a normal classpath.
            if (CvPdfCheck.class.getResource("CvPdfCheck.class").toString().contains("BOOT-INF/")) {
                command.add("-Dloader.main=" + Worker.class.getName());
                command.add("org.springframework.boot.loader.launch.PropertiesLauncher");
            } else {
                command.add(Worker.class.getName());
            }
            var builder = new ProcessBuilder(command).redirectInput(file.toFile())
                    .redirectOutput(ProcessBuilder.Redirect.DISCARD)
                    .redirectError(ProcessBuilder.Redirect.DISCARD);
            // Keep application credentials out of the parser process.
            builder.environment().keySet().removeIf(key ->
                    !key.equalsIgnoreCase("SystemRoot") && !key.equalsIgnoreCase("TEMP")
                    && !key.equalsIgnoreCase("TMP") && !key.equalsIgnoreCase("PATH"));
            var process = builder.start();
            try {
                if (!process.waitFor(10, TimeUnit.SECONDS)) return false;
                if (process.exitValue() == 1) throw new IOException("CV validator unavailable");
                return process.exitValue() == 0;
            } finally {
                if (process.isAlive()) process.destroyForcibly().waitFor();
            }
        } finally {
            Files.deleteIfExists(file);
        }
    }

    public static final class Worker {
        public static void main(String[] args) {
            try (var document = Loader.loadPDF(System.in.readAllBytes())) {
                int pages = document.getNumberOfPages();
                if (document.isEncrypted() || pages < 1 || pages > 50) System.exit(2);
                int actual = 0;
                for (var page : document.getPages()) {
                    if (++actual > 50) System.exit(2);
                }
                if (actual != pages) System.exit(2);
            } catch (IOException | RuntimeException | StackOverflowError | OutOfMemoryError invalid) {
                System.exit(2);
            }
        }
    }
}
