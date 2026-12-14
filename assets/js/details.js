// Strimmer creation detail interactions (front-end preview).
(() => {
  const descriptions = {
    1:"A moving story about choices, courage and the future we build with every decision.",
    2:"A late-night sonic journey made for quiet thoughts and open skies.",
    3:"A visual study of texture, memory and the beauty found in imperfect things.",
    4:"An encouraging guide to personal growth, self-awareness and becoming more intentional.",
    5:"A collection of intimate letters about love, distance and the words we keep inside.",
    6:"A calm spoken-word experience exploring stillness, reflection and inner clarity.",
    7:"A city, a thousand dreams and one unforgettable journey through ambition and belonging.",
    8:"An uplifting instrumental release about hope, renewal and fresh beginnings."
  };
  const dialog = document.getElementById("detail-modal");
  let currentId = null;
  const price = value => value === 0 ? "Free" : "₦" + Number(value).toLocaleString("en-NG");

  document.getElementById("product-grid").addEventListener("click", event => {
    const button = event.target.closest('[data-action="details"]');
    if (!button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    currentId = Number(button.dataset.id);
    const item = creations.find(entry => entry.id === currentId);
    if (!item) return;
    document.getElementById("detail-cover").style.background = item.style;
    document.getElementById("detail-word").textContent = item.word;
    document.getElementById("detail-category").textContent = item.category;
    document.getElementById("detail-title").textContent = item.title;
    document.getElementById("detail-creator").textContent = "Created by " + item.creator;
    document.getElementById("detail-description").textContent = descriptions[item.id];
    document.getElementById("detail-price").textContent = price(item.price);
    document.getElementById("detail-likes").textContent = "♥ " + (item.likes + (liked.has(item.id) ? 1 : 0)) + " appreciations";
    document.getElementById("detail-like").textContent = liked.has(item.id) ? "♥ Liked" : "♡ Like";
    dialog.showModal();
  }, true);

  document.getElementById("detail-like").addEventListener("click", () => {
    if (currentId === null) return;
    liked.has(currentId) ? liked.delete(currentId) : liked.add(currentId);
    const item = creations.find(entry => entry.id === currentId);
    document.getElementById("detail-like").textContent = liked.has(currentId) ? "♥ Liked" : "♡ Like";
    document.getElementById("detail-likes").textContent = "♥ " + (item.likes + (liked.has(currentId) ? 1 : 0)) + " appreciations";
    renderCreations();
  });
  document.getElementById("detail-gift").addEventListener("click", () => {
    showToast("Gift checkout is coming with Strimmer Wallet.");
  });
  document.getElementById("detail-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
})();
