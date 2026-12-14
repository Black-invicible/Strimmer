// Strimmer Creator Studio: browser-local draft management preview.
(() => {
  const section = document.getElementById("creator-studio");
  const list = document.getElementById("studio-drafts");
  const empty = document.getElementById("studio-empty");
  const count = document.getElementById("studio-draft-count");
  const modal = document.getElementById("publish-modal");
  const title = document.getElementById("creation-title");
  const category = document.getElementById("creation-category");
  const description = document.getElementById("creation-description");
  const price = document.getElementById("creation-price");
  let editingId = null;

  const readDrafts = () => {
    try { return JSON.parse(localStorage.getItem("strimmer-drafts") || "[]"); }
    catch { return []; }
  };
  const writeDrafts = drafts => {
    try { localStorage.setItem("strimmer-drafts", JSON.stringify(drafts)); return true; }
    catch { showToast("Could not update drafts in this browser."); return false; }
  };
  const safe = value => String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
  const openStudio = () => {
    section.classList.remove("hidden");
    section.scrollIntoView({behavior:"smooth",block:"start"});
    render();
  };
  function render() {
    const drafts = readDrafts().sort((a,b) => new Date(b.savedAt || 0) - new Date(a.savedAt || 0));
    count.textContent = drafts.length;
    empty.classList.toggle("hidden", drafts.length > 0);
    list.innerHTML = drafts.map(draft => `
      <article class="studio-draft">
        <div class="studio-draft-main">
          <strong>${safe(draft.title || "Untitled draft")}</strong>
          <span>${safe(draft.category || "Uncategorised")} · ${draft.price ? "₦" + Number(draft.price).toLocaleString("en-NG") : "Free"} · ${draft.attachment ? "File selected: " + safe(draft.attachment.name) + " · " : ""}Updated ${draft.savedAt ? new Date(draft.savedAt).toLocaleDateString() : "recently"}</span>
        </div>
        <div class="studio-draft-actions">
          <button type="button" data-edit="${draft.id}">Edit</button>
          <button type="button" class="delete-draft" data-delete="${draft.id}">Delete</button>
        </div>
      </article>`).join("");
  }

  document.getElementById("studio-nav").addEventListener("click", event => {
    event.preventDefault();
    openStudio();
  });
  document.getElementById("studio-new").addEventListener("click", () => {
    editingId = null;
    title.value = "";
    description.value = "";
    price.value = "";
    category.value = "Ebooks";
    document.querySelector("#publish-modal .eyebrow").textContent = "Creator studio · New draft";
    document.querySelector("#publish-modal h2").textContent = "Create a draft";
    modal.showModal();
  });

  list.addEventListener("click", event => {
    const edit = event.target.closest("[data-edit]");
    const remove = event.target.closest("[data-delete]");
    if (edit) {
      const draft = readDrafts().find(item => String(item.id) === edit.dataset.edit);
      if (!draft) return;
      editingId = draft.id;
      title.value = draft.title || "";
      category.value = draft.category || "Ebooks";
      description.value = draft.description || "";
      price.value = draft.price || "";
      if (window.StrimmerClearSelectedFile) window.StrimmerClearSelectedFile();
      document.querySelector("#publish-modal .eyebrow").textContent = "Creator studio · Editing draft";
      document.querySelector("#publish-modal h2").textContent = "Edit your draft";
      modal.showModal();
    }
    if (remove) {
      if (!confirm("Delete this saved draft from this device?")) return;
      writeDrafts(readDrafts().filter(item => String(item.id) !== remove.dataset.delete));
      render();
      showToast("Draft deleted from this device.");
    }
  });

  // Capture phase lets draft edits replace the normal "create new draft" handler.
  document.getElementById("save-draft").addEventListener("click", event => {
    if (editingId === null) {
      setTimeout(render, 30);
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    const drafts = readDrafts();
    const index = drafts.findIndex(item => String(item.id) === String(editingId));
    if (index < 0) { editingId = null; showToast("That draft could not be found."); return; }
    const nextTitle = title.value.trim();
    if (!nextTitle) { showToast("Add a title before saving your draft."); return; }
    drafts[index] = {
      ...drafts[index],
      title: nextTitle,
      category: category.value,
      description: description.value.trim(),
      price: Number(price.value) || 0,
      attachment: window.StrimmerSelectedFile || drafts[index].attachment || null,
      savedAt: new Date().toISOString()
    };
    if (writeDrafts(drafts)) {
      modal.close();
      editingId = null;
      render();
      showToast("Draft updated on this device.");
    }
  }, true);

  document.getElementById("hero-publish").addEventListener("click", () => { editingId = null; });
  document.getElementById("publish-btn").addEventListener("click", () => { editingId = null; });
  window.addEventListener("storage", render);
  render();
})();