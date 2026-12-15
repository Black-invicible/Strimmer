// Strimmer Creator Studio: cloud-first draft management with local fallback.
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
  const statusLabel = document.querySelector(".studio-list-heading span");
  const disclaimer = document.querySelector(".studio-disclaimer");
  const bookmarkList = document.getElementById("studio-bookmarks");
  const bookmarkEmpty = document.getElementById("studio-bookmarks-empty");
  let cloudDrafts = [];
  let loading = false;

  const readLocal = () => {
    try { return JSON.parse(localStorage.getItem("strimmer-drafts") || "[]"); }
    catch { return []; }
  };
  const safe = value => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
  const money = value => Number(value) ? "₦" + Number(value).toLocaleString("en-NG") : "Free";

  function openStudio() {
    section.classList.remove("hidden");
    section.scrollIntoView({behavior:"smooth",block:"start"});
    render();
    if (window.StrimmerUser) loadCloud();
  }

  function renderBookmarks() {
    let bookmarks = [];
    try { bookmarks = JSON.parse(localStorage.getItem("strimmer-reader-bookmarks") || "[]"); } catch { bookmarks = []; }
    bookmarkEmpty.classList.toggle("hidden", bookmarks.length > 0);
    bookmarkList.innerHTML = bookmarks.sort((a,b) => new Date(b.savedAt) - new Date(a.savedAt)).map(item => `
      <article class="studio-draft">
        <div class="studio-draft-main"><strong>${safe(item.title || "Saved story")}</strong><span>Bookmarked at ${Math.max(0,Math.min(100,Number(item.progress)||0))}% · ${item.savedAt ? new Date(item.savedAt).toLocaleDateString() : "recently"}</span></div>
        <div class="studio-draft-actions"><button type="button" data-open-bookmark="${safe(item.id)}">Resume</button><button type="button" class="delete-draft" data-remove-bookmark="${safe(item.id)}">Remove</button></div>
      </article>`).join("");
  }

  function render() {
    const signedIn = Boolean(window.StrimmerUser);
    const drafts = signedIn ? cloudDrafts : readLocal();
    count.textContent = loading ? "…" : (signedIn ? drafts.filter(item => item.status !== "published").length : drafts.length);
    empty.classList.toggle("hidden", loading || drafts.length > 0);
    renderBookmarks();
    if (loading) {
      list.innerHTML = '<div class="studio-empty">Loading your cloud drafts…</div>';
      return;
    }
    list.innerHTML = drafts.map(draft => {
      const id = signedIn ? draft.id : draft.id;
      const attachment = signedIn ? draft.file_name : draft.attachment?.name;
      const reviewLabel = signedIn ? (draft.review_status==="pending"?"Under review":draft.review_status==="approved"?"Approved":draft.review_status==="changes_requested"?"Changes requested":draft.review_status==="rejected"?"Not approved":!draft.cover_image_path?"Needs cover art":"Ready to submit") : "Saved on this device";
      const updated = draft.updated_at || draft.savedAt;
      return `
        <article class="studio-draft">
          <div class="studio-draft-main">
            <strong>${safe(draft.title || "Untitled draft")}</strong>
            <span>${safe(draft.category || "Uncategorised")} · ${money(draft.price)} · ${safe(reviewLabel)} · ${draft.cover_image_path ? "Cover added · " : "Cover missing · "}${attachment ? "File: " + safe(attachment) + " · " : ""}Updated ${updated ? new Date(updated).toLocaleDateString() : "recently"}</span>
          </div>
          <div class="studio-draft-actions">
            ${signedIn && draft.file_path ? '<button type="button" data-file="' + safe(id) + '">Open file</button>' : ''}
            <button type="button" data-edit="${safe(id)}">${signedIn && !draft.cover_image_path ? "Add cover art" : "Edit"}</button>
            <button type="button" class="delete-draft" data-delete="${safe(id)}">Delete</button>
          </div>
        </article>`;
    }).join("");
  }

  async function loadCloud() {
    if (!window.StrimmerUser || !window.StrimmerLoadCreations) return;
    loading = true; render();
    try {
      cloudDrafts = await window.StrimmerLoadCreations();
      window.StrimmerStudioItems = cloudDrafts;
      const publishedCount = document.getElementById("studio-published-count");
      if (publishedCount) publishedCount.textContent = cloudDrafts.filter(item => item.status === "published").length;
      statusLabel.textContent = "Saved to your Strimmer account";
      disclaimer.textContent = "Your creations are stored in your Strimmer cloud account. Drafts are private; published items appear in the public marketplace.";
    } catch (error) {
      statusLabel.textContent = "Cloud connection issue";
      disclaimer.textContent = error.message || "Could not load your cloud drafts.";
    } finally { loading = false; render(); }
  }

  document.getElementById("studio-nav").addEventListener("click", event => {
    event.preventDefault(); openStudio();
  });

  document.getElementById("studio-new").addEventListener("click", () => {
    window.StrimmerEditingCreation = null;
    window.StrimmerEditingLocalDraftId = null;
    title.value = ""; description.value = ""; price.value = ""; category.value = "Ebooks";
    if (window.StrimmerClearSelectedFile) window.StrimmerClearSelectedFile();
    window.StrimmerClearSelectedCover?.();
    document.querySelector("#publish-modal .eyebrow").textContent = "Creator studio · New draft";
    document.querySelector("#publish-modal h2").textContent = "Create a draft";
    modal.showModal();
  });

  bookmarkList.addEventListener("click", event => {
    const open = event.target.closest("[data-open-bookmark]");
    const remove = event.target.closest("[data-remove-bookmark]");
    if (remove) {
      const id = remove.dataset.removeBookmark;
      const bookmarks = JSON.parse(localStorage.getItem("strimmer-reader-bookmarks") || "[]").filter(item => String(item.id) !== id);
      localStorage.setItem("strimmer-reader-bookmarks", JSON.stringify(bookmarks));
      renderBookmarks();
      showToast("Reading bookmark removed.");
    }
    if (open) {
      const item = liveCreations.find(creation => String(creation.id) === open.dataset.openBookmark);
      if (item && window.StrimmerOpenCreationFile) window.StrimmerOpenCreationFile(item);
      else showToast("This story is not currently available in the marketplace.");
    }
  });

  window.addEventListener("strimmer:bookmarks-changed", renderBookmarks);

  list.addEventListener("click", async event => {
    const edit = event.target.closest("[data-edit]");
    const remove = event.target.closest("[data-delete]");
    const file = event.target.closest("[data-file]");
    if (edit) {
      const draft = window.StrimmerUser
        ? cloudDrafts.find(item => String(item.id) === edit.dataset.edit)
        : readLocal().find(item => String(item.id) === edit.dataset.edit);
      if (!draft) return;
      if (window.StrimmerUser) {
        window.StrimmerEditingLocalDraftId = null;
        window.StrimmerEditingCreation = draft;
        title.value = draft.title || "";
        category.value = draft.category || "Ebooks";
        description.value = draft.description || "";
        price.value = draft.price ?? "";
      } else {
        window.StrimmerEditingCreation = null;
        window.StrimmerEditingLocalDraftId = draft.id;
        title.value = draft.title || "";
        category.value = draft.category || "Ebooks";
        description.value = draft.description || "";
        price.value = draft.price || "";
      }
      if (window.StrimmerClearSelectedFile) window.StrimmerClearSelectedFile();
      window.StrimmerClearSelectedCover?.();
      document.querySelector("#publish-modal .eyebrow").textContent = "Creator studio · Editing draft";
      document.querySelector("#publish-modal h2").textContent = "Edit your draft";
      modal.showModal();
    }
    if (remove) {
      if (!confirm("Delete this draft permanently?")) return;
      try {
        if (window.StrimmerUser) {
          const draft = cloudDrafts.find(item => String(item.id) === remove.dataset.delete);
          if (!draft) return;
          await window.StrimmerDeleteCreation(draft);
          await loadCloud();
          showToast("Cloud draft deleted.");
        } else {
          localStorage.setItem("strimmer-drafts", JSON.stringify(readLocal().filter(item => String(item.id) !== remove.dataset.delete)));
          render();
          showToast("Draft deleted from this device.");
        }
      } catch (error) { showToast(error.message || "Could not delete this draft."); }
    }
    if (file) {
      const draft = cloudDrafts.find(item => String(item.id) === file.dataset.file);
      if (!draft) return;
      try {
        const url = await window.StrimmerGetCreationFile(draft);
        if (url) window.open(url, "_blank", "noopener");
      } catch (error) { showToast(error.message || "Could not open this file."); }
    }
  });

  document.getElementById("save-draft").addEventListener("click", event => {
    if (!window.StrimmerUser && window.StrimmerEditingLocalDraftId !== undefined && window.StrimmerEditingLocalDraftId !== null) {
      event.preventDefault(); event.stopImmediatePropagation();
      const drafts = readLocal();
      const index = drafts.findIndex(item => String(item.id) === String(window.StrimmerEditingLocalDraftId));
      if (index < 0) { window.StrimmerEditingLocalDraftId = null; showToast("That local draft could not be found."); return; }
      if (!title.value.trim()) { showToast("Add a title before saving your draft."); return; }
      drafts[index] = { ...drafts[index], title:title.value.trim(), category:category.value, description:description.value.trim(), price:Number(price.value)||0, attachment:window.StrimmerSelectedFile||drafts[index].attachment||null, savedAt:new Date().toISOString() };
      localStorage.setItem("strimmer-drafts", JSON.stringify(drafts));
      window.StrimmerEditingLocalDraftId = null; modal.close(); render(); showToast("Local draft updated."); return;
    }
    if (!window.StrimmerUser || !window.StrimmerEditingCreation) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!title.value.trim()) { showToast("Add a title before saving your draft."); return; }
    const button = document.getElementById("save-draft");
    button.disabled = true; button.textContent = "Updating cloud draft…";
    window.StrimmerSaveToCloud({
      id: window.StrimmerEditingCreation.id,
      title: title.value.trim(),
      category: category.value,
      description: description.value.trim(),
      price: Number(price.value) || 0,
      file: window.StrimmerSelectedBlob || null,
      coverFile: window.StrimmerSelectedCoverBlob || null
    }).then(() => {
      modal.close(); window.StrimmerEditingCreation = null;
      if (window.StrimmerClearSelectedFile) window.StrimmerClearSelectedFile();
      window.StrimmerClearSelectedCover?.();
      showToast("Cloud draft updated.");
      return loadCloud();
    }).catch(error => showToast(error.message || "Could not update draft."))
      .finally(() => { button.disabled = false; button.textContent = "Save local draft"; });
  }, true);

  window.addEventListener("strimmer:session", event => {
    if (event.detail?.user) loadCloud();
    else { cloudDrafts = []; statusLabel.textContent = "Saved on this device"; disclaimer.textContent = "Sign in to save drafts and files to your Strimmer cloud account."; render(); }
  });
  window.addEventListener("strimmer:creations-changed", loadCloud);
  window.addEventListener("storage", render);
  render();
})();