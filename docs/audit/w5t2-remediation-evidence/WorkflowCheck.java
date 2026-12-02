import java.nio.file.*;
import java.util.*;
import org.yaml.snakeyaml.Yaml;

class WorkflowCheck {
    public static void main(String[] args) throws Exception {
        Map<?, ?> root = new Yaml().load(Files.readString(Path.of(args[0])));
        Map<?, ?> jobs = (Map<?, ?>) root.get("jobs");
        if (jobs.size() != 3) throw new AssertionError("Preserve three CI jobs");
        String backend = ((Map<?, ?>) jobs.get("backend-tests")).get("steps").toString();
        if (!backend.contains("-Ppostgres-it clean verify") || backend.contains("failsafe:integration-test")) {
            throw new AssertionError("Run verify lifecycle exactly once");
        }
        Map<?, ?> docker = (Map<?, ?>) jobs.get("week3-integration");
        if (!((Map<?, ?>) docker.get("env")).get("COMPOSE_PROJECT_NAME").equals("career-w5t2")) {
            throw new AssertionError("Match W5 smoke isolation guard");
        }
        String smoke = docker.get("steps").toString();
        for (String path : List.of("scripts/test-week3-integration.ps1", "scripts/test-week4-e2e.py",
                "backend/src/test/runtime/w5t2-smoke.py")) {
            if (!smoke.contains(path) || !Files.isRegularFile(Path.of(path))) throw new AssertionError(path);
        }
        System.out.println("PASS YAML parse, three jobs, verify lifecycle, project guard and W3/W4/W5 script paths");
    }
}
