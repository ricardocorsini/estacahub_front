"""Executa o caso de carga com a FastAPI do checkout indicado e um cluster temporário."""
import csv
import io
import json
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile

FRONT = Path(__file__).resolve().parents[2]
REVISAO = "02c80c98bdacce289ee2b4b95107525bb6b93370"
CASO = "tests/referencias/carga_admissivel_v1"


def carregar_referencia(back, arquivo):
    return subprocess.check_output(
        ["git", "-C", str(back), "show", f"{REVISAO}:{CASO}/{arquivo}"], encoding="utf-8"
    )


def executar():
    back = Path(os.environ.get("ESTACAHUB_BACK", FRONT.parent / "estacahub_back")).resolve()
    if not (back / "app/main.py").is_file():
        sys.exit("Defina ESTACAHUB_BACK com o caminho do checkout de estacahub_back.")
    if not all(shutil.which(cmd) for cmd in ("initdb", "pg_ctl")):
        sys.exit("Inclua os binários initdb e pg_ctl do PostgreSQL no PATH.")

    entrada = json.loads(carregar_referencia(back, "entrada.json"))
    esperados = list(csv.DictReader(io.StringIO(carregar_referencia(back, "esperados.csv"))))
    with tempfile.TemporaryDirectory(prefix="estacahub-e2e-") as pasta:
        temporario = Path(pasta)
        referencia = temporario / "referencia.json"
        referencia.write_text(json.dumps({"entrada": entrada, "esperados": esperados}), encoding="utf-8")
        banco = temporario / "pgdata"
        senha = secrets.token_hex(24)
        arquivo_senha = temporario / "senha"
        arquivo_senha.write_text(senha + "\n", encoding="ascii")
        subprocess.run([
            "initdb", "-D", str(banco), "-U", "estacahub_teste", "-A", "scram-sha-256",
            "--pwfile", str(arquivo_senha), "--encoding=UTF8", "--no-locale",
        ], check=True, stdout=subprocess.DEVNULL)
        arquivo_senha.unlink()
        with socket.socket() as reserva:
            reserva.bind(("127.0.0.1", 0))
            porta = reserva.getsockname()[1]
        pg_ctl = ["pg_ctl", "-D", str(banco), "-w"]
        opcoes = f"-h 127.0.0.1 -p {porta} -c unix_socket_directories=''"
        log = temporario / "postgres.log"
        try:
            subprocess.run([*pg_ctl, "-l", str(log), "-o", opcoes, "start"], check=True)
        except subprocess.CalledProcessError:
            if log.exists():
                print(log.read_text(errors="replace"), file=sys.stderr)
            raise
        try:
            ambiente = {
                **os.environ,
                "ESTACAHUB_BACK": str(back),
                "ESTACAHUB_REFERENCIA": str(referencia),
                "PATH": str(Path(sys.executable).parent) + os.pathsep + os.environ["PATH"],
                "POSTGRES_USER": "estacahub_teste", "POSTGRES_PASSWORD": senha,
                "POSTGRES_HOST": "127.0.0.1", "POSTGRES_PORT": str(porta), "POSTGRES_DB": "postgres",
                "JWT_SECRET_KEY": secrets.token_hex(32), "AUTH_COOKIE_SECURE": "false",
            }
            return subprocess.run(
                ["node", "node_modules/@playwright/test/cli.js", "test",
                 "--config", "tests/integracao/playwright.config.js", *sys.argv[1:]],
                cwd=FRONT, env=ambiente, check=False,
            ).returncode
        finally:
            subprocess.run([*pg_ctl, "-m", "fast", "stop"], check=True)


if __name__ == "__main__":
    sys.exit(executar())
