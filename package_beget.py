import os
import shutil
import zipfile
import subprocess


def clean_build_artifacts():
    print("Cleaning old build artifacts and caches...")
    for path in ["dist", "dev-dist", "server.js", "site_beget.zip", "public/site_beget.zip", "beget_deploy.tar.gz"]:
        if os.path.isdir(path):
            shutil.rmtree(path, ignore_errors=True)
        elif os.path.isfile(path):
            try:
                os.remove(path)
            except OSError:
                pass


def build_project():
    clean_build_artifacts()
    print("Running npm run build...")
    subprocess.run(["npm", "run", "build"], check=True)


def create_zip():
    zip_path = "site_beget.zip"
    print(f"Packaging Beget Cloud VPS bundle into {zip_path}...")

    if not os.path.isdir("dist"):
        raise RuntimeError("dist directory does not exist after npm run build")
    if not os.path.isfile("server.js"):
        raise RuntimeError("server.js bundle does not exist after npm run build")

    exclude_files = {
        "pvz_database.json",
        "pvz_relational.sqlite",
        "db.json",
        "config.php",
        ".env",
        ".env.local",
        ".git",
        "site_beget.zip",
        "beget_deploy.tar.gz",
    }

    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zipf:
        # 1. Built Vite frontend (dist/ -> dist/ inside VPS app folder, excluding AI Studio preview screenshots)
        for root, dirs, files in os.walk("dist"):
            dirs[:] = [d for d in dirs if d not in ("data", ".git", "__pycache__", "aistudio")]
            for file in files:
                if (
                    file in exclude_files
                    or file.endswith(".sqlite")
                    or file.endswith(".db")
                    or file.endswith(".zip")
                    or file.endswith(".tar.gz")
                ):
                    continue
                file_path = os.path.join(root, file)
                archive_name = os.path.relpath(file_path, ".")
                zipf.write(file_path, archive_name)

        # 2. Compiled Node.js server bundle & manifest files
        for required_file in ["server.js", "package.json", "ecosystem.config.cjs", ".env.example"]:
            if not os.path.exists(required_file):
                raise RuntimeError(f"Required VPS file missing: {required_file}")
            zipf.write(required_file, required_file)

        for optional_file in [
            "package-lock.json",
            "nginx.beget.conf.example",
            "ИНСТРУКЦИЯ_БЕГЕТ_VPS.md",
            "ИНФО-ПРОЕКТА.md",
        ]:
            if os.path.exists(optional_file):
                zipf.write(optional_file, optional_file)

        # 3. SQL migrations, systemd service & VPS shell scripts
        if os.path.isdir("migrations"):
            for root, _dirs, files in os.walk("migrations"):
                for file in sorted(files):
                    if file.endswith(".sql"):
                        file_path = os.path.join(root, file)
                        zipf.write(file_path, os.path.relpath(file_path, "."))

        if os.path.exists("deploy/skladin.service.example"):
            zipf.write("deploy/skladin.service.example", "deploy/skladin.service.example")

        for script_file in ["scripts/vps-setup.sh", "scripts/vps-deploy.sh"]:
            if os.path.exists(script_file):
                info = zipfile.ZipInfo(script_file)
                info.external_attr = 0o755 << 16
                with open(script_file, "rb") as f:
                    zipf.writestr(info, f.read(), compress_type=zipfile.ZIP_DEFLATED)

    size = os.path.getsize(zip_path)
    print(f"Built clean Beget Cloud VPS archive {zip_path} ({size} bytes)")


if __name__ == "__main__":
    build_project()
    create_zip()
