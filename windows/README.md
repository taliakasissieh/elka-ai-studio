# ELKA AI — Showroom Package for Windows

ELKA AI is a design, sales and manufacturing-preparation assistant for the ELKA showroom. This folder installs it on the showroom computer. Since V9, designs, technical drawings, cut lists and work orders come from ELKA AI's own engineering model; 2020 Design is optional.

**Status: prepared and tested on Linux with stand-ins for the AI model and Blender. Not yet installed or tested on Windows, with Ollama, with Blender, or with 2020 Design.** Manufacturing data uses **demonstration construction rules** until a manager enters and confirms ELKA's real rules (Staff › Design › Factory rules); release to production is blocked until then. See `docs/V9-REPORT.md` and `docs/OWNER-SUMMARY-V9.md`.

| What | How | Cost |
|---|---|---|
| App | The same ELKA AI web app as the iPad prototype, in local mode (`web/`) | Free |
| Server | `server/elka_server.py` — Python standard library only, SQLite database | Free (Python) |
| Local AI | Ollama with an open model (default `qwen3:8b`, Apache 2.0) | Free |
| Technical & manufacturing (V9) | Engineering model, drawings, cut list, cutting layouts, approvals and work orders in the app (`#mfg`). No CNC output until ELKA confirms its machines. | Free |
| Photoreal renders (V9, optional) | Blender (GPL-3.0) on this PC: set `blender.exe` in `config.json`; the fixed template is `tools/blender_scene.py` | Free |
| 2020 Design V13 (optional since V9) | `connector/` — written for ELKA's 2020 Design Live Version 13: DXF plan, designer instructions, CSV and Application Integration XML import, supervised automation with a V13 and licence gate (see `docs/CONNECTOR-2020.md`) | Free |
| Voice | Windows' own voices and, optionally, Whisper (MIT) for local speech recognition and Piper (GPL-3.0, installed separately, licence-checked voices only). See `docs/VOICE.md` | Free |
| Kiosk | Microsoft Edge full-screen kiosk mode | Included in Windows |

The extra software cost is $0. Nothing needs a paid API, a Claude account or the WhatsApp Business API.

## Quick start (on the showroom computer, later)

1. Install **Python 3.10 or newer** from python.org. Tick *Add python.exe to PATH*.
2. Optional: install **Ollama** from ollama.com for the local AI. Without it, the guided assistant still works.
3. Copy this `ELKA-AI` folder to the computer, for example to `C:\ELKA-AI`.
4. Double-click `install.bat`. It runs the self-tests, creates the database, asks for the first manager account, downloads the AI model, and adds two desktop shortcuts.
5. Open **ELKA AI Staff**, sign in, and complete *Staff → Setup*: brand, catalogue, materials, prices and policies.
6. Open **ELKA AI Showroom** for the customer kiosk.

See `docs/INSTALL.md` for the full steps, including how to lock the computer so customers cannot reach the Windows desktop.

## Folder

```
ELKA-AI/
  install.bat, install.ps1     install (no administrator rights needed)
  start-elka.bat               server + full-screen customer kiosk
  start-staff.bat              server + normal window at the staff dashboard
  stop-elka.bat, backup-elka.bat
  config.json                  port, AI model, connector settings
  server/elka_server.py        local server: app, API, accounts, AI relay
  connector/                   2020 Design toolkit (py -m connector ...)
  web/                         the ELKA AI app (local mode)
  templates/                   catalogue CSV template, 2020 report mapping example
  tests/                       self-tests (py -m unittest discover -s tests)
  docs/                        guides
  data/  backups/              created on first run; private, never share
```

## Guides

| Guide | For |
|---|---|
| [INSTALL](docs/INSTALL.md) | Installing and locking the showroom computer |
| [STAFF-GUIDE](docs/STAFF-GUIDE.md) | Daily use, onboarding real data, approvals |
| [CUSTOMER-GUIDE](docs/CUSTOMER-GUIDE.md) | What customers see; text for a showroom card |
| [MODELS](docs/MODELS.md) | Local AI models, hardware and licences |
| [CONNECTOR-2020](docs/CONNECTOR-2020.md) | 2020 Design integration methods and the investigation plan |
| [SECURITY](docs/SECURITY.md) | Accounts, privacy, what the AI can and cannot do |
| [DATABASE](docs/DATABASE.md) | Tables, backups, restore |
| [TESTING](docs/TESTING.md) | What has been tested, and the on-site test plan |
| [TROUBLESHOOTING](docs/TROUBLESHOOTING.md) | Common problems |

## ملخص بالعربية

هذه حزمة تثبيت ELKA AI على كمبيوتر المعرض (ويندوز) بجانب رخصة 2020 Design الحالية. كل البرامج المستخدمة مجانية: بايثون، وOllama للذكاء الاصطناعي المحلي، ووضع الكشك في متصفح Edge. لم تُجرَّب الحزمة بعد على ويندوز أو مع 2020 Design، ولن يظهر "متصل" إلا بعد اختبار حقيقي تحت إشراف الموظفين. للبدء: ثبّت بايثون، ثم شغّل `install.bat`، ثم أكمل صفحة "الإعداد" في لوحة الموظفين لإدخال الكتالوج والأسعار والسياسات الحقيقية.
