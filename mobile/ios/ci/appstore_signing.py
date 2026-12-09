#!/usr/bin/env python3
"""Signing for the TestFlight upload, with no Mac and no registered iPhone.

Xcode's automatic signing archives with a *development* profile, which needs
a registered device ("Your team has no devices…"). Instead, with the App
Store Connect API key, this script:

  setup    makes sure the bundle ID exists with Push Notifications and the
           app has its App Store Connect record (stops with the steps if
           not: the API cannot create it), creates a
           fresh Apple Distribution certificate (key made here, never stored)
           and an App Store profile for it, installs both in a temporary
           keychain, and writes their ids to $GITHUB_OUTPUT;
  cleanup  deletes the profile, revokes the certificate and the keychain, so
           the team never runs into Apple's certificate limit. Builds already
           on TestFlight or the App Store are not affected by the revoke.

Environment: APPSTORE_API_KEY_P8, APPSTORE_KEY_ID, APPSTORE_ISSUER_ID,
BUNDLE_ID, RUNNER_TEMP, GITHUB_RUN_NUMBER (cleanup also CERT_ID, PROFILE_ID,
KEYCHAIN). Standard library only; uses /usr/bin/openssl and security(1).
"""
import base64
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request

API = "https://api.appstoreconnect.apple.com"
OPENSSL = "/usr/bin/openssl"  # macOS LibreSSL: its .p12 files import into the keychain
TMP = os.environ.get("RUNNER_TEMP", "/tmp")
KEY_FILE = os.path.join(TMP, "asc_api_key.p8")


def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def der_to_raw(sig: bytes) -> bytes:
    """An ECDSA signature in DER (what openssl writes) to r||s (what JWT wants)."""
    assert sig[0] == 0x30
    i = 2 if sig[1] < 0x80 else 2 + (sig[1] & 0x7F)
    out = b""
    for _ in range(2):
        assert sig[i] == 0x02
        n = sig[i + 1]
        part = sig[i + 2 : i + 2 + n].lstrip(b"\x00")
        out += part.rjust(32, b"\x00")
        i += 2 + n
    return out


def token() -> str:
    with open(KEY_FILE, "w") as f:
        f.write(os.environ["APPSTORE_API_KEY_P8"].strip() + "\n")
    now = int(time.time())
    header = {"alg": "ES256", "kid": os.environ["APPSTORE_KEY_ID"].strip(), "typ": "JWT"}
    payload = {"iss": os.environ["APPSTORE_ISSUER_ID"].strip(), "iat": now, "exp": now + 1100, "aud": "appstoreconnect-v1"}
    signing_input = f"{b64url(json.dumps(header).encode())}.{b64url(json.dumps(payload).encode())}"
    der = subprocess.run(
        [OPENSSL, "dgst", "-sha256", "-sign", KEY_FILE], input=signing_input.encode(), capture_output=True, check=True
    ).stdout
    return f"{signing_input}.{b64url(der_to_raw(der))}"


_TOKEN = None


def api(method: str, path: str, body=None):
    global _TOKEN
    _TOKEN = _TOKEN or token()
    req = urllib.request.Request(
        API + path,
        method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"Authorization": f"Bearer {_TOKEN}", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as res:
            raw = res.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="replace")
        try:
            errors = json.loads(detail).get("errors", [])
            detail = "; ".join(f"{x.get('title')}: {x.get('detail')}" for x in errors) or detail
        except ValueError:
            pass
        raise SystemExit(f"::error::App Store Connect {method} {path.split('?')[0]} failed ({e.code}): {detail}")


def run(*args, **kw):
    return subprocess.run(list(args), check=True, **kw)


def output(**values):
    path = os.environ.get("GITHUB_OUTPUT")
    lines = "".join(f"{k}={v}\n" for k, v in values.items())
    if path:
        with open(path, "a") as f:
            f.write(lines)
    print(lines, end="")


def bundle_id(identifier: str) -> str:
    found = api("GET", f"/v1/bundleIds?filter[identifier]={identifier}&limit=200")["data"]
    exact = [b for b in found if b["attributes"]["identifier"] == identifier]
    if exact:
        bid = exact[0]["id"]
    else:
        print(f"Registering the bundle ID {identifier}")
        bid = api(
            "POST",
            "/v1/bundleIds",
            {"data": {"type": "bundleIds", "attributes": {"identifier": identifier, "name": "Xtend", "platform": "IOS"}}},
        )["data"]["id"]
    caps = api("GET", f"/v1/bundleIds/{bid}/bundleIdCapabilities")["data"]
    if not any(c["attributes"].get("capabilityType") == "PUSH_NOTIFICATIONS" for c in caps):
        print("Turning on Push Notifications for the bundle ID")
        api(
            "POST",
            "/v1/bundleIdCapabilities",
            {
                "data": {
                    "type": "bundleIdCapabilities",
                    "attributes": {"capabilityType": "PUSH_NOTIFICATIONS"},
                    "relationships": {"bundleId": {"data": {"type": "bundleIds", "id": bid}}},
                }
            },
        )
    return bid


def setup():
    identifier = os.environ["BUNDLE_ID"]
    run_no = os.environ.get("GITHUB_RUN_NUMBER", str(int(time.time())))
    bid = bundle_id(identifier)
    # The upload needs the app's record in App Store Connect, which Apple's
    # API cannot create. Without it the export only says "Error Downloading
    # App Information", so stop here with the steps instead.
    apps = api("GET", f"/v1/apps?filter[bundleId]={identifier}&limit=10")["data"]
    if not any(a["attributes"].get("bundleId") == identifier for a in apps):
        raise SystemExit(
            f"::error::App Store Connect has no app for {identifier} yet, so TestFlight cannot take the upload. "
            f"Create it once: appstoreconnect.apple.com, Apps, +, New App: platform iOS, name Xtend, "
            f"bundle ID {identifier}, SKU xtend. Then run this workflow again."
        )

    key = os.path.join(TMP, "dist_key.pem")
    csr = os.path.join(TMP, "dist.csr")
    run(OPENSSL, "req", "-new", "-newkey", "rsa:2048", "-nodes", "-keyout", key, "-out", csr,
        "-subj", "/CN=Xtend CI/O=Xtend/C=NG", stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    with open(csr) as f:
        csr_pem = f.read()
    cert = api(
        "POST",
        "/v1/certificates",
        {"data": {"type": "certificates", "attributes": {"certificateType": "DISTRIBUTION", "csrContent": csr_pem}}},
    )["data"]
    cert_id = cert["id"]
    # Written at once, so cleanup revokes it even if a later step fails.
    output(cert_id=cert_id)

    cert_der = os.path.join(TMP, "dist.cer")
    cert_pem = os.path.join(TMP, "dist.pem")
    p12 = os.path.join(TMP, "dist.p12")
    with open(cert_der, "wb") as f:
        f.write(base64.b64decode(cert["attributes"]["certificateContent"]))
    run(OPENSSL, "x509", "-inform", "DER", "-in", cert_der, "-out", cert_pem)
    p12_pass = b64url(os.urandom(18))
    run(OPENSSL, "pkcs12", "-export", "-inkey", key, "-in", cert_pem, "-out", p12, "-passout", f"pass:{p12_pass}")

    keychain = os.path.join(TMP, "xtend-signing.keychain-db")
    kc_pass = b64url(os.urandom(18))
    run("security", "create-keychain", "-p", kc_pass, keychain)
    output(keychain=keychain)
    run("security", "set-keychain-settings", "-lut", "21600", keychain)
    run("security", "unlock-keychain", "-p", kc_pass, keychain)
    run("security", "import", p12, "-k", keychain, "-P", p12_pass, "-T", "/usr/bin/codesign", "-T", "/usr/bin/security")
    # Apple's intermediate certificate, in case the runner lacks it.
    wwdr = os.path.join(TMP, "AppleWWDRCAG3.cer")
    try:
        urllib.request.urlretrieve("https://www.apple.com/certificateauthority/AppleWWDRCAG3.cer", wwdr)
        subprocess.run(["security", "import", wwdr, "-k", keychain], check=False)
    except Exception as e:  # noqa: BLE001
        print(f"::warning::Could not fetch Apple's WWDR certificate ({e}); using the runner's")
    run("security", "set-key-partition-list", "-S", "apple-tool:,apple:,codesign:", "-s", "-k", kc_pass, keychain,
        stdout=subprocess.DEVNULL)
    existing = subprocess.run(["security", "list-keychains", "-d", "user"], capture_output=True, text=True).stdout
    others = [k.strip().strip('"') for k in existing.splitlines() if k.strip()]
    run("security", "list-keychains", "-d", "user", "-s", keychain, *others)
    for p in (key, p12, cert_der):
        os.remove(p)

    name = f"Xtend CI {run_no} {int(time.time())}"
    profile = api(
        "POST",
        "/v1/profiles",
        {
            "data": {
                "type": "profiles",
                "attributes": {"name": name, "profileType": "IOS_APP_STORE"},
                "relationships": {
                    "bundleId": {"data": {"type": "bundleIds", "id": bid}},
                    "certificates": {"data": [{"type": "certificates", "id": cert_id}]},
                },
            }
        },
    )["data"]
    output(profile_id=profile["id"], profile_name=name)
    content = base64.b64decode(profile["attributes"]["profileContent"])
    uuid = profile["attributes"]["uuid"]
    home = os.path.expanduser("~")
    for folder in ("Library/MobileDevice/Provisioning Profiles", "Library/Developer/Xcode/UserData/Provisioning Profiles"):
        d = os.path.join(home, folder)
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, f"{uuid}.mobileprovision"), "wb") as f:
            f.write(content)
    print(f"Signing ready: certificate {cert_id}, profile '{name}'")


def cleanup():
    profile_id = os.environ.get("PROFILE_ID")
    cert_id = os.environ.get("CERT_ID")
    keychain = os.environ.get("KEYCHAIN")
    if keychain:
        subprocess.run(["security", "delete-keychain", keychain], check=False)
    for kind, ident in (("profiles", profile_id), ("certificates", cert_id)):
        if not ident:
            continue
        try:
            api("DELETE", f"/v1/{kind}/{ident}")
            print(f"Removed {kind[:-1]} {ident}")
        except SystemExit as e:
            print(str(e).replace("::error::", "::warning::"))
    if os.path.exists(KEY_FILE):
        os.remove(KEY_FILE)


if __name__ == "__main__":
    try:
        {"setup": setup, "cleanup": cleanup}[sys.argv[1]]()
    finally:
        if os.path.exists(KEY_FILE):
            os.remove(KEY_FILE)
