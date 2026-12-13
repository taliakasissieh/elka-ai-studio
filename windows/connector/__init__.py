"""ELKA AI - 2020 Design connector toolkit.

Integration methods, in order of preference (each used only after it is verified on ELKA's installed version):
  1. Official APIs / supported integrations   -> not assumed. 2020 has partner integrations (e.g. magicplan, set up with an
                                                  API key in File > Preferences); ask 2020/Cyncly whether ELKA's licence includes one.
  2. Official import / export formats         -> dxf_export (DXF floor plan to trace), report_import (CSV reports exported by 2020)
  3. Windows UI Automation                     -> investigate (read-only discovery), automation (supervised runner)
  4. Supervised on-screen automation           -> automation (dry-run by default, emergency stop, audit log)
  5. Structured instructions for a designer    -> instructions (always available)

Nothing in this package claims a connection. connector.status.status() reports "connected" only after a verified test run.
"""
__all__ = ['status', 'dxf_export', 'instructions', 'report_import', 'investigate', 'automation']
