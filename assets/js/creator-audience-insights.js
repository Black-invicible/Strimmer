// Creator audience insights: private aggregate analytics from Strimmer's Supabase RPC.
import { supabase } from "../../src/shared/lib/supabase-client.js";

(() => {
  const section = document.getElementById("creator-audience-insights");
  if (!section) return;

  const status = document.getElementById("creator-audience-status");
  const content = document.getElementById("creator-audience-content");
  const periodSelect = document.getElementById("creator-audience-period");
  const refreshButton = document.getElementById("creator-audience-refresh");
  const number = value => Number(value || 0).toLocaleString("en-NG");
  let loading = false;
  let lastLoadedUser = null;

  function showStatus(message, isError = false) {
    status.textContent = message;
    status.classList.toggle("is-error", isError);
    status.classList.remove("hidden");
    content.classList.add("hidden");
  }

  function renderChart(targetId, rows, valueFor, titleFor) {
    const target = document.getElementById(targetId);
    const max = Math.max(1, ...rows.map(valueFor));
    target.innerHTML = rows.map(row => {
      const value = valueFor(row);
      const height = value ? Math.max(4, value / max * 100) : 2;
      const date = new Date(row.day + "T00:00:00");
      const label = date.toLocaleDateString("en-NG", { day: "numeric", month: "short" });
      return `<div class="creator-audience-bar-column" title="${titleFor(row)}">
        <span class="creator-audience-bar-value">${number(value)}</span>
        <div class="creator-audience-bar-track"><i style="height:${height}%"></i></div>
        <small>${label}</small>
      </div>`;
    }).join("");
  }

  function render(data) {
    document.getElementById("audience-total-followers").textContent = number(data.total_followers);
    document.getElementById("audience-new-followers").textContent = number(data.new_followers);
    document.getElementById("audience-engaged").textContent = number(data.engaged_audience);
    document.getElementById("audience-posts").textContent = number(data.public_posts);
    document.getElementById("audience-reactions").textContent = number(data.reactions);
    document.getElementById("audience-comments").textContent = number(data.comments);

    const daily = Array.isArray(data.daily) ? data.daily : [];
    renderChart("audience-follow-chart", daily, row => Number(row.follows || 0),
      row => row.day + " · " + number(row.follows) + " active new follows");
    renderChart("audience-engagement-chart", daily, row => Number(row.reactions || 0) + Number(row.comments || 0),
      row => row.day + " · " + number(row.reactions) + " reactions · " + number(row.comments) + " comments");
    status.classList.add("hidden");
    content.classList.remove("hidden");
  }

  async function load() {
    const user = window.StrimmerUser;
    if (!user?.id) {
      lastLoadedUser = null;
      showStatus("Sign in to view your audience insights.");
      return;
    }
    if (loading) return;
    loading = true;
    refreshButton.disabled = true;
    refreshButton.textContent = "Loading…";
    try {
      const { data, error } = await supabase.rpc("strimmer_creator_audience_insights", {
        p_period: periodSelect.value
      });
      if (error) throw error;
      if (!data || typeof data !== "object") throw new Error("No audience analytics were returned.");
      lastLoadedUser = user.id;
      render(data);
    } catch (error) {
      showStatus(error?.message || "Could not load audience insights. Please try again.", true);
    } finally {
      loading = false;
      refreshButton.disabled = false;
      refreshButton.textContent = "Refresh";
    }
  }

  refreshButton.addEventListener("click", load);
  periodSelect.addEventListener("change", load);
  window.addEventListener("strimmer:session", event => {
    if (event.detail?.user) load();
    else {
      lastLoadedUser = null;
      showStatus("Sign in to view your audience insights.");
    }
  });

  const studio = document.getElementById("creator-studio");
  if (studio && typeof MutationObserver !== "undefined") {
    const observer = new MutationObserver(() => {
      if (!studio.classList.contains("hidden") && window.StrimmerUser?.id && lastLoadedUser !== window.StrimmerUser.id) load();
    });
    observer.observe(studio, { attributes: true, attributeFilter: ["class"] });
  }

  supabase.auth.getSession().then(({ data }) => {
    if (data.session?.user && window.StrimmerUser?.id) load();
  }).catch(() => {});
  window.setInterval(() => {
    if (!document.hidden && !studio?.classList.contains("hidden") && window.StrimmerUser?.id) load();
  }, 60_000);
})();
