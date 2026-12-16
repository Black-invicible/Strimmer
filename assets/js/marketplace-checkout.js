const supabase = window.StrimmerSupabase;
const modal = document.getElementById("marketplace-purchases-modal");
const list = document.getElementById("marketplace-purchases-list");
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const toast = message => { if (window.showToast) window.showToast(message); else alert(message); };

window.StrimmerLoadMarketplacePurchases = async () => {
  if (!supabase) throw new Error("Strimmer account services are still loading.");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sign in to view your purchases.");
  const { data, error } = await supabase.from("strimmer_marketplace_orders")
    .select("id,amount,currency,status,paid_at,created_at,creations(id,title,category,file_path,file_name,mime_type)")
    .eq("buyer_id", user.id).order("created_at", { ascending: false }).limit(100);
  if (error) throw error;
  const purchases = await Promise.all((data || []).map(async order => {
    const creation = order.creations;
    let downloadUrl = null;
    if (order.status === "paid" && creation?.file_path) {
      const { data: signed, error: signError } = await supabase.storage.from("strimmer-creations").createSignedUrl(creation.file_path, 300, { download: creation.file_name || true });
      if (!signError) downloadUrl = signed?.signedUrl || null;
    }
    return { ...order, creation, downloadUrl };
  }));
  return purchases;
};

window.StrimmerOpenPurchases = async () => {
  if (!supabase) return toast("Account services are still loading. Try again shortly.");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) { window.StrimmerHandleAccountClick?.(); return; }
  modal?.showModal();
  list.innerHTML = '<p class="social-empty">Loading your digital library…</p>';
  try {
    const purchases = await window.StrimmerLoadMarketplacePurchases();
    list.innerHTML = purchases.length ? purchases.map(order => {
      const name = order.creation?.title || "Creator release";
      const status = order.status === "paid" ? "Payment verified" : order.status === "processing" ? "Payment processing" : order.status;
      const action = order.status === "paid" && order.downloadUrl
        ? '<a class="btn btn-gold marketplace-download" href="' + esc(order.downloadUrl) + '" target="_blank" rel="noopener">Download / open ↗</a>'
        : '<span class="marketplace-purchase-status">' + esc(status) + '</span>';
      return '<article class="marketplace-purchase-row"><div class="marketplace-purchase-copy"><strong>' + esc(name) + '</strong><small>' + esc(order.creation?.category || "Digital creation") + ' · ₦' + Number(order.amount).toLocaleString("en-NG") + '</small><span class="marketplace-purchase-status">' + esc(status) + '</span></div>' + action + '</article>';
    }).join("") : '<p class="social-empty">You have not purchased any creations yet.</p>';
  } catch (error) {
    list.innerHTML = '<p class="social-empty">' + esc(error.message || "Could not load your purchases.") + '</p>';
  }
};

window.StrimmerBuyCreation = async creationId => {
  if (!supabase) return toast("Account services are still loading. Try again shortly.");
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) { window.StrimmerHandleAccountClick?.(); return; }
  const button = document.querySelector('.marketplace-buy[data-id="' + CSS.escape(String(creationId)) + '"]');
  const original = button?.textContent;
  if (button) { button.disabled = true; button.textContent = "Preparing checkout…"; }
  try {
    const { data, error } = await supabase.functions.invoke("strimmer-art-payments", {
      body: { action: "initialize_marketplace", creation_id: creationId }
    });
    if (error) throw error;
    if (data?.already_paid) { await window.StrimmerOpenPurchases(); return; }
    if (!data?.checkout_url) throw new Error(data?.error || "Paystack did not return a checkout link.");
    window.location.assign(data.checkout_url);
  } catch (error) {
    toast(error.message || "Could not start checkout.");
    if (button) { button.disabled = false; button.textContent = original || "Buy securely ↗"; }
  }
};

document.getElementById("marketplace-purchases-open")?.addEventListener("click", () => window.StrimmerOpenPurchases());
document.getElementById("marketplace-purchases-close")?.addEventListener("click", () => modal?.close());

const params = new URLSearchParams(location.search);
const reference = params.get("reference");
if (reference?.startsWith("STRIMMER_MARKET_")) {
  (async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      const { data, error } = await supabase.functions.invoke("strimmer-art-payments", { body: { action: "verify_marketplace", reference } });
      if (error || !data?.verified) throw error || new Error("Payment is still being confirmed. Check My purchases in a moment.");
      history.replaceState({}, "", location.pathname + location.hash);
      window.showToast?.("Payment verified. Your purchase is now in My purchases.");
      await window.StrimmerOpenPurchases();
    } catch (error) {
      window.showToast?.(error.message || "Payment confirmation is pending. Please check My purchases shortly.");
    }
  })();
}
