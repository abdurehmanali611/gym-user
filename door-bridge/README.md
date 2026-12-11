# Door bridge

A small service that runs **at each gym**, on the same network as the fingerprint or
face door device. It copies the backend's allow-list onto the device and sends the
device's scans back, so the door lets in exactly the people who are paid up.

```
gym backend  <--HTTPS (device token)-->  bridge  <--LAN-->  door device
```

- The device keeps the biometric templates. The bridge and the backend only handle
  **machine IDs**, names and validity dates, never fingerprints or faces.
- Expiry works without the internet. Where a device supports a validity date it is
  written onto the device (the Hikvision adapter does this); the ZKTeco adapter instead
  enforces it itself on every pass from a local file (see the ZKTeco section), so with a
  ZKTeco terminal the bridge PC must stay on.
- A person who stops being allowed is **denied, not deleted**, so re-allowing them
  needs no new enrollment.
- A locked branch (apex fee overdue) is **frozen**: the device keeps its last list.
- Scans are queued on the device and sent when the backend is reachable again.

## Run

1. In gym-user (manager), add a door device and copy its **token** (shown once).
2. Create `.env` next to this file. Put one `NAME=value` per line, with comments only on
   lines of their own (anything after a value becomes part of it):

```
# BRIDGE_ADAPTER is simulated, zkteco or hikvision (see below)
GYM_API_URL=https://your-backend.example.com/api
BRIDGE_TOKEN=gdb_...
BRIDGE_ADAPTER=simulated
POLL_SECONDS=30
```

3. `python -m bridge.main --once` to test, `python -m bridge.main` to run. Python 3.10+,
   no third-party packages. `python -m bridge.main --probe` connects to the device, prints
   its info and exits (for installers).

## Tests

```
python -m unittest discover -s tests -v
```

## Adding a vendor adapter

Implement `DeviceAdapter` (`bridge/adapters/base.py`): `allow(machine_id, name,
valid_until)`, `deny(machine_id)`, `read_events(after)`, and optionally `maintain()`
(runs every pass, even when the backend is down) and `probe()`. Raise `AdapterError`
when the device is unreachable or refuses a command: the sync loop logs it, does not
advance the allow-list cursor, reports `device_online: False` and retries next pass.
Then register it in `build_adapter` in `bridge/main.py`. Choose a device that has, at
minimum: a LAN API, local template storage, a relay output and offline operation. A
per-user validity period is nice to have: Hikvision below uses one, and ZKTeco shows how
the bridge copes without one.

## ZKTeco adapter (`BRIDGE_ADAPTER=zkteco`)

For standalone ZKTeco fingerprint/face terminals (SpeedFace, MB, iFace, K40 families)
using the ZK protocol over TCP port 4370. Standard library only, no `pyzk` needed.

> **Status: verified only against a fake server (`tests/fake_zk_server.py`). It has not
> been run on real hardware.** Do the commissioning steps below on the first real device
> and read "Least sure" before trusting it.

### Settings

| Variable | Default | Meaning |
|---|---|---|
| `BRIDGE_ADAPTER` | `simulated` | set to `zkteco` |
| `ZK_HOST` | (required) | LAN address of the terminal; give it a fixed IP or a DHCP reservation |
| `ZK_PORT` | `4370` | |
| `ZK_PASSWORD` | `0` | the device **comm key** (terminal menu: Comm > Connect Password), a number; `0` = none. Never logged |
| `ZK_TIMEOUT` | `5` | seconds per socket operation |
| `ZK_TIMEZONE_OFFSET_MINUTES` | `180` | the zone the device clock is set to, in minutes from UTC (Ethiopia = 180). Used to turn scan times into UTC and to decide when a validity date ends |
| `ZK_STATE_FILE` | `zkteco-state.json` | the expiry sidecar (see below). Back it up and keep it next to the bridge |
| `ZK_USER_RECORD_SIZE` | `0` (auto) | `28` or `72`. Only needed if the device has **no users yet** and is an older 28-byte model |

### What it does on the device

- Machine ID = the ZK **user id** (as text) and, where possible, the **uid** (same number;
  if that uid is held by someone else, the next free uid, remembered in the sidecar).
- `allow` writes the person's **name** and sets them **enabled**. `deny` sets them
  **disabled**. Nobody is ever deleted. The adapter does not create, read or delete
  fingerprint/face templates, and cannot send the delete or clear commands (they are not
  defined in the code). Existing card, password, group and admin level are preserved.
- The receptionist enrolls the finger/face on the terminal under that machine ID. An
  allowed person with no template yet simply cannot scan until enrolled.
- Anyone on the device that the backend never mentioned is left alone.

### Expiry is done by the bridge, not by the device (device-dependent)

The ZK TCP protocol has no portable "valid until" for a user. Some newer firmwares have a
per-user validity period, but it is set through firmware-specific tables that this
adapter does **not** use. **This adapter does not rely on any device-side validity
period.** Instead:

1. Every `valid_until` is saved in `zkteco-state.json` next to the bridge.
2. At the start of **every pass, before talking to the backend**, the adapter disables
   anyone whose `valid_until` has ended (end of that day in the device zone), and anyone
   the backend denied who is still enabled on the device (for example enrolled
   afterwards). So expiry still works **with the internet down**, as long as the bridge
   PC is running and can reach the terminal.
3. This step only ever disables. People are enabled only when the backend allows them.

Consequence: **if the bridge PC is off or cut off from the terminal, expiry is not
enforced** (the terminal keeps its last state). Run the bridge as a service that starts on
boot, on a machine that stays on. `--probe` prints `extended_user_format` as a hint that
the firmware might support device-side validity; that is a possible future improvement
and is not used today.

### Events (what the door log can and cannot tell us)

Scan times are converted from the device clock to UTC with `ZK_TIMEZONE_OFFSET_MINUTES`
(keep the terminal clock correct; `--probe` prints the device time next to the bridge's
time in the device zone). Most firmwares log only scans they accepted, so every event is
`allow`, with the verify method as the reason (`fingerprint`, `face`, `card`,
`password`). A rejected scan usually leaves **no** log entry, so denials will not show up
in attendance. Events are sent once: the bridge keeps the time of the last accepted
event, and two scans in the very same second as that marker could be missed (the log has
one-second resolution). The adapter never clears the device log; if the log fills, clear
it from the device menu after confirming events reached the backend.

### Probe

```
python -m bridge.main --probe
```

Reads `.env` (no backend settings needed), connects, prints serial, firmware,
user/fingerprint/face counts and the device time, and exits. It exits with a clear
message if it cannot connect or the comm key is wrong.

### Hardware checklist

- A ZKTeco **standalone access-control** terminal with **Ethernet (TCP/IP)**, fingerprint
  and/or face, and a **relay output** for the door lock and exit button. Not a pure
  time-clock with no relay.
- A lock that suits the door (fail-secure or fail-safe per fire rules), a power supply, a
  request-to-exit button, and a UPS or battery if power is unreliable.
- A bridge PC or mini-PC that stays on, on the **same LAN/VLAN** as the terminal, with
  Python 3.10+ and internet access to the backend.
- The terminal on a **fixed IP**; write down its serial number and comm key.
- Before buying: confirm the model answers on port 4370 (cloud-only models may not) and
  its menu has Comm > Connect Password.

### First-day commissioning

1. Wire power, network and lock. In the terminal menu set a fixed IP, set the **clock and
   time zone correctly**, and set a comm key (or leave it at 0).
2. On the bridge PC, `.env`:
   ```
   GYM_API_URL=...
   BRIDGE_TOKEN=gdb_...
   BRIDGE_ADAPTER=zkteco
   ZK_HOST=192.168.x.x
   ZK_PASSWORD=<comm key>
   ZK_TIMEZONE_OFFSET_MINUTES=180
   ```
3. `python -m bridge.main --probe`. Expect serial, firmware and counts. Check that
   `device_time` matches `bridge_time_in_device_zone` (within a minute). If not, fix the
   terminal clock or `ZK_TIMEZONE_OFFSET_MINUTES`.
4. In gym-user register one **test person** and approve their payment so the backend
   allows them. Note their machine ID.
5. `python -m bridge.main --once`. The test person must now appear on the terminal (menu:
   User Mgmt) with that ID and name, **enabled**. If the log says the device "did not
   keep" the flag, stop and see "Least sure", item 1.
6. **Enroll** the test person's finger or face on the terminal under that ID.
7. **Allow check:** scan. The door opens. Run `--once`; the scan reaches the backend as an
   `allow` with the correct UTC time.
8. **Deny check:** make the backend deny them (unpaid), run `--once`, scan again. The door
   must **not** open, and the user must still exist (disabled) on the terminal with the
   fingerprint intact. Re-allow, `--once`, scan: the door opens with no re-enrollment.
9. **Expiry check:** with the bridge PC disconnected from the internet, edit that person's
   `valid_until` in `zkteco-state.json` to yesterday and run `--once`: the log says the
   user was disabled and the door refuses them. Then restore (re-sync from the backend).
10. **Offline check:** unplug the terminal and run `--once`: the log says the door device
    is offline, with no crash. Plug it back in and run again: it catches up.
11. Run `python -m bridge.main` as a service that restarts on boot.

### Least sure (check these first on real hardware)

1. **The "disabled" flag.** Disabling sets bit 0 of the user's privilege byte (0 = user,
   14 = admin; disabled = +1), as I recall the ZK convention. If a firmware ignores it,
   the adapter reads the user back and fails with a clear error rather than pretending
   the person is denied. Still do commissioning step 8 for real: a disabled user must not
   open the door.
2. **User record layout.** The 72-byte (newer) and 28-byte (older) layouts are
   auto-detected from the user count; the 28-byte layout is the one I am least sure of.
   Updating an existing user is assumed to keep its fingerprint/face templates (step 8
   proves it).
3. **Buffered reads.** The PREPARE_BUFFER / READ_BUFFER / FREE_DATA exchange for the user
   table and log (both the "data straight back" and the "chunked" styles are handled), and
   using function code 0 in the request.
4. **Packet details.** The checksum quirk (computed with the previous reply id), the
   comm-key hashing, and whether the device verifies the checksum at all.
5. **CMD_GET_FREE_SIZES field positions** (user, fingerprint, record and face counts),
   used by `--probe` and to pick record layouts.
6. **Attendance layouts** (40, 16 and 8 byte) and the time encoding. A wrong time shows up
   in step 7.
7. Whether a rejected scan is ever logged (assumed not).
8. Whether `CMD_REFRESHDATA` after each write is needed or harmful, and writing a user
   while someone is scanning.

## Hikvision adapter (`BRIDGE_ADAPTER=hikvision`)

For Hikvision face / fingerprint access-control terminals (the DS-K1T "MinMoe" and
similar families) over **ISAPI**, the device's own HTTP API, with digest login. Standard
library only, no Hikvision SDK.

> **Status: verified only against a fake server (`tests/fake_hik_server.py`). It has not
> been run on real hardware.** Do the commissioning steps below on the first real device
> and read "Least sure" before trusting it.

### Settings

| Variable | Default | Meaning |
|---|---|---|
| `BRIDGE_ADAPTER` | `simulated` | set to `hikvision` |
| `HIK_HOST` | (required) | LAN address of the terminal; give it a fixed IP or a DHCP reservation |
| `HIK_PORT` | `80` | HTTP port |
| `HIK_USERNAME` | `admin` | a device account allowed to manage people and read events |
| `HIK_PASSWORD` | (required) | that account's password. Never logged |
| `HIK_TIMEOUT` | `8` | seconds per request |
| `HIK_TIMEZONE_OFFSET_MINUTES` | `180` | the zone the device clock is set to, in minutes from UTC (Ethiopia = 180) |
| `HIK_DOOR_NO` | `1` | the door on the terminal that people are given access to |
| `HIK_PLAN_TEMPLATE` | `1` | the device's access schedule for that door (`1` is normally "all day") |
| `HIK_STATE_FILE` | `hikvision-state.json` | what each ID should be (see below). Keep it next to the bridge |

The bridge talks plain HTTP on the gym's own network; digest login means the password
is not sent as text. Keep the terminal off public networks.

### What it does on the device

- Machine ID = the device's **Employee No.**
- `allow` writes the person's **name**, door permission and a **validity period** ending
  at the end of `valid_until` (no end date: 2037). `deny` sets a period that ended in 2000.
  Nobody is ever deleted, and the adapter never creates, reads or deletes face or
  fingerprint data. User type, other doors and anything else set at the terminal are kept.
- **Expiry is enforced by the terminal itself**, so it works with the bridge PC off and
  the internet down, as long as the terminal clock is right.
- The receptionist enrolls the face/finger on the terminal under that Employee No.
- `hikvision-state.json` remembers what each ID should be. Every pass closes any period
  on the terminal that is longer than that (for example someone added by hand after the
  backend had already denied them). It never opens or extends access.
- Anyone on the device that the backend never mentioned is left alone.
- If the login is rejected the bridge waits 15 minutes before trying again, because the
  terminals lock the account after a few wrong passwords. Fix `.env` and restart.

### Events

The first run reads the last 30 days; after that, everything newer than the last scan
the backend accepted. These terminals log refusals too, so the door log shows `allow`
(face, fingerprint, card) and `deny` (expired, no permission, not matched) for people
with a machine ID. Door-sensor, remote-open and alarm events are not sent. Two scans in
the very same second as the last sent one could be missed.

### Hardware checklist

- A Hikvision **access-control terminal** with Ethernet, face and/or fingerprint, a
  **relay output** (or its secure door control unit), and **ISAPI** on its HTTP port.
- The same lock, power, exit button, bridge PC and fixed-IP advice as for ZKTeco above.
- Before buying: confirm the model supports ISAPI person management with a per-person
  validity period (cloud-only or video-intercom-only models may not).

### First-day commissioning

1. **Activate** the terminal (set the admin password), give it a fixed IP, and set the
   **clock and time zone correctly**.
2. On the bridge PC, `.env`:
   ```
   GYM_API_URL=...
   BRIDGE_TOKEN=gdb_...
   BRIDGE_ADAPTER=hikvision
   HIK_HOST=192.168.x.x
   HIK_USERNAME=admin
   HIK_PASSWORD=<device password>
   ```
3. `python -m bridge.main --probe`. Expect model, serial, firmware and the number of
   people. Check that `device_time` matches `bridge_time_in_device_zone`.
4. Register one **test person** in gym-user, approve their payment, `--once`. They must
   appear on the terminal with their machine ID as Employee No. and an end date.
5. **Enroll** their face or finger under that Employee No.
6. **Allow check:** scan. The door opens; `--once` sends the scan as `allow` with the
   correct time.
7. **Deny check:** make the backend deny them, `--once`, scan again. The door must
   **not** open and the face must still be enrolled. Re-allow: it opens with no
   re-enrollment.
8. **Offline expiry check:** give them an end date of today on the terminal, stop the
   bridge, set the terminal clock to tomorrow, scan: refused. Restore the clock.
9. Run `python -m bridge.main` as a service that restarts on boot.

### Least sure (check these first on real hardware)

1. **Firmware differences.** ISAPI paths and fields vary by model. The adapter uses
   `UserInfo/Search`, `/Record`, `/Modify`, `/Count`, `AcsEvent`, `System/deviceInfo`
   and `System/time`.
2. **Denying by an expired period** (step 7). The adapter reads the first change in each
   direction back and fails loudly if the terminal did not keep it, but only a real scan
   proves the door stays shut.
3. **Does `Modify` keep enrolled face/finger data and fields it was not sent?**
4. **Event codes** (`major` 5, and the `minor` codes in `PASSED` / `REFUSED` in
   `hikvision.py`). A code not listed is not sent: if real scans are missing from the
   door log, look here first.
5. **Door and schedule numbers** (`HIK_DOOR_NO`, `HIK_PLAN_TEMPLATE`).
6. Login algorithm (MD5 or SHA-256 digest) and the account lock rules.
