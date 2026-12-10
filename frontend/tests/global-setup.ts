import { execSync } from "node:child_process";
import path from "node:path";

const run = (command: string) =>
  execSync(command, {
    cwd: path.resolve(__dirname, "../.."),
    stdio: ["ignore", "ignore", "inherit"],
  });

// Runs the app in a throwaway container with no volume, so tests never touch
// real data. The returned function is the global teardown.
export default async function globalSetup() {
  run("docker build --quiet -t pm .");
  run("docker rm -f pm-e2e");
  run("docker run -d --name pm-e2e -p 127.0.0.1:8001:8000 pm");

  const deadline = Date.now() + 30_000;
  const isUp = () =>
    fetch("http://127.0.0.1:8001/api/health").then(
      (response) => response.ok,
      () => false
    );
  while (!(await isUp())) {
    if (Date.now() > deadline) {
      throw new Error("The pm-e2e container did not start. See: docker logs pm-e2e");
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  return () => run("docker rm -f pm-e2e");
}
