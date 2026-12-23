# KingFX roadmap

- [x] Accounts and sign-in in the phone app
- [x] Product keys: activate in app, owner creates keys
- [x] Live prices and chart (Deriv public feed)
- [x] Connect Deriv with API token + App ID (balance, positions, orders)
- [x] Connect MetaApi (Exness, XM, FTMO): balance, positions, orders
- [x] Auto Trade (HH/HL buy, LH/LL sell; 1% risk, TP 1:2, max daily loss $50, max 2 trades), real accounts allowed
- [ ] Test real broker orders end to end: waits on the user's Deriv token + App ID or MetaApi token + Account ID
- [ ] Auto Trade with the app closed (server-side): not built; Auto Trade runs while the app is open
- [x] Deriv order fix: real error codes in a popup, retry the session, demo/real check, Reconnect Deriv button, Demo Simulation fallback
- [x] Welcome screen for first-time users (Create New Account / Login), product key gate with "Invalid Product Key. Contact Admin."
- [x] Owner dashboard: KINGFX-XXXX-XXXX-XXXX keys, key type, 1 device per key, activate / deactivate / delete keys, user list, block a user
- [x] Find Broker screen (MT5 style): search, broker list, "CAN'T FIND YOUR BROKER?", disclaimer, then Screen 2
- [x] Use the uploaded logo as the app icon and on the welcome screen; "Created by T. Mutibvu" signature at the bottom
- [ ] Sign in and try the new screens end to end (welcome, details, product key, owner dashboard, Deriv order): needs the user to sign in in the app
