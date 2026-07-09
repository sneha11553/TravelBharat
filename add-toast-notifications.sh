#!/bin/bash
# TravelBharat — add-toast-notifications.sh
# Run from inside your TravelBharat project folder:
#   chmod +x add-toast-notifications.sh
#   ./add-toast-notifications.sh
#
# What it does:
# 1. Adds a showToast() helper + CSS to admin-ui.js / styles.css.
# 2. Calls showToast("Saved successfully") after: destination save,
#    attraction save, attraction delete, submission approve, submission
#    reject.
#
# Safe to run more than once.

set -e

if [ ! -f "admin-ui.js" ]; then
  echo "❌ admin-ui.js not found. cd into your project folder first."
  exit 1
fi

echo "1/6  Adding showToast() function to admin-ui.js..."
if ! grep -q "function showToast" admin-ui.js; then
  cat >> admin-ui.js << 'EOF'

/* ============ TOAST NOTIFICATIONS ============ */
function showToast(message, type = "success") {
  let el = document.getElementById("toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.className = `toast show ${type}`;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { el.className = "toast"; }, 2500);
}
EOF
fi

echo "2/6  Adding toast CSS to styles.css..."
if ! grep -q "#toast" styles.css; then
  cat >> styles.css << 'EOF'

/* ---- toast notifications (admin panel) ---- */
#toast {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 9999;
  padding: 12px 20px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  color: #fff;
  background: #1f8a4c;
  box-shadow: 0 6px 20px rgba(0,0,0,0.2);
  opacity: 0;
  transform: translateY(12px);
  pointer-events: none;
  transition: opacity 0.25s ease, transform 0.25s ease;
}
#toast.show { opacity: 1; transform: translateY(0); }
#toast.error { background: #c0392b; }
EOF
fi

echo "3/6  Hooking destination save..."
python3 - << 'PYEOF'
import re
with open("admin-ui.js") as f:
    content = f.read()

old = '''      const saved = await upsertState(stateObj);
      renderDashboard();
      openDestModal(saved.id); // reopen refreshed (now shows attractions section if it was new)'''
new = '''      const saved = await upsertState(stateObj);
      renderDashboard();
      openDestModal(saved.id); // reopen refreshed (now shows attractions section if it was new)
      showToast("Saved successfully");'''
if old in content and "showToast(\"Saved successfully\");\n      openDestModal" not in content:
    content = content.replace(old, new, 1)

with open("admin-ui.js", "w") as f:
    f.write(content)
PYEOF

echo "4/6  Hooking attraction save + delete..."
python3 - << 'PYEOF'
import re
with open("admin-ui.js") as f:
    content = f.read()

old_save = '''      await saveAttraction(stateId, attrId, attrObj);
      document.getElementById("attrModalOverlay").classList.remove("open");
      renderDashboard();
      openDestModal(stateId);'''
new_save = '''      await saveAttraction(stateId, attrId, attrObj);
      document.getElementById("attrModalOverlay").classList.remove("open");
      renderDashboard();
      openDestModal(stateId);
      showToast("Saved successfully");'''
if old_save in content:
    content = content.replace(old_save, new_save, 1)

old_del = '''        await deleteAttraction(id, attrId);
        renderDashboard();
        openDestModal(id);'''
new_del = '''        await deleteAttraction(id, attrId);
        renderDashboard();
        openDestModal(id);
        showToast("Attraction deleted");'''
if old_del in content:
    content = content.replace(old_del, new_del, 1)

with open("admin-ui.js", "w") as f:
    f.write(content)
PYEOF

echo "5/6  Hooking submission approve..."
python3 - << 'PYEOF'
with open("admin-ui.js") as f:
    content = f.read()

old = '''        await approveSubmission(b.dataset.approveSub, "");
        renderDashboard();'''
new = '''        await approveSubmission(b.dataset.approveSub, "");
        renderDashboard();
        showToast("Submission approved");'''
if old in content:
    content = content.replace(old, new, 1)

with open("admin-ui.js", "w") as f:
    f.write(content)
PYEOF

echo "6/6  Hooking submission reject..."
python3 - << 'PYEOF'
with open("admin-ui.js") as f:
    content = f.read()

old = '''      await rejectSubmission(subId, document.getElementById("rejectNote").value.trim());
      document.getElementById("reviewModalOverlay").classList.remove("open");
      renderDashboard();'''
new = '''      await rejectSubmission(subId, document.getElementById("rejectNote").value.trim());
      document.getElementById("reviewModalOverlay").classList.remove("open");
      renderDashboard();
      showToast("Submission rejected");'''
if old in content:
    content = content.replace(old, new, 1)

with open("admin-ui.js", "w") as f:
    f.write(content)
PYEOF

echo ""
echo "✅ Done. Hard-refresh admin.html (Cmd+Shift+R) and try saving a destination."
