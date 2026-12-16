// Modular public identity profile screen. Data is supplied by the identity feature.
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const initials = value => (String(value || "Strimmer").trim().split(/\s+/).slice(0,2).map(part => part[0]).join("") || "S").toUpperCase();

function avatar(profile) {
  const name = profile.display_name || profile.username || "Strimmer member";
  return profile.avatar_url
    ? '<img class="identity-profile-photo" src="' + escapeHtml(profile.avatar_url) + '" alt="' + escapeHtml(name) + ' profile photo">'
    : '<span class="identity-profile-photo identity-profile-initials" aria-hidden="true">' + escapeHtml(initials(name)) + '</span>';
}

export function renderIdentityProfile({ profile, followers = 0, following = 0, creations = [], posts = [], isFollowing = false, viewerId = null }) {
  if (!profile) return '<p class="social-empty">This profile is not available.</p>';
  const name = profile.display_name || profile.username || "Strimmer member";
  const ownProfile = viewerId === profile.id;
  const badge = window.StrimmerIdentityBadge?.(profile.id) || "";
  const creationMarkup = creations.length
    ? '<div class="identity-profile-grid">' + creations.map(item =>
        '<article class="identity-creation"><span class="identity-creation-type">' + escapeHtml(item.category || "Creation") + '</span><strong>' + escapeHtml(item.title || "Untitled") + '</strong><p>' + escapeHtml(item.description || "") + '</p><small>' + (Number(item.price) === 0 ? "Free" : "₦" + Number(item.price).toLocaleString("en-NG")) + '</small></article>'
      ).join("") + '</div>'
    : '<p class="identity-profile-empty">No published creations yet.</p>';
  const postMarkup = posts.length
    ? posts.map(item => '<article class="identity-profile-post"><p>' + escapeHtml(item.body || "") + '</p><time>' + (item.created_at ? new Date(item.created_at).toLocaleDateString() : "") + '</time></article>').join("")
    : '<p class="identity-profile-empty">No public posts yet.</p>';

  return '<section class="identity-profile-screen">' +
    '<header class="identity-profile-header">' +
      '<div class="identity-profile-avatar-wrap">' + avatar(profile) + '</div>' +
      '<div class="identity-profile-heading"><span class="identity-profile-kicker">MEMBER PROFILE</span><h2>' + escapeHtml(name) + ' ' + badge + '</h2><p>@' + escapeHtml(profile.username || "member") + '</p></div>' +
    '</header>' +
    '<p class="identity-profile-bio">' + escapeHtml(profile.bio || "This member has not added a bio yet.") + '</p>' +
    '<div class="identity-profile-stats" aria-label="Profile statistics">' +
      '<div><strong>' + Number(followers) + '</strong><span>Followers</span></div>' +
      '<div><strong>' + Number(following) + '</strong><span>Following</span></div>' +
      '<div><strong>' + creations.length + '</strong><span>Creations</span></div>' +
    '</div>' +
    (!ownProfile && viewerId ? '<nav class="identity-profile-actions" aria-label="Member actions">' +
      '<button class="btn btn-gold" id="profile-follow-action" data-following="' + String(!!isFollowing) + '">' + (isFollowing ? "Following · Unfollow" : "＋ Follow") + '</button>' +
      '<button class="btn btn-outline" id="profile-message-action">Message</button>' +
      '<button class="btn btn-outline" id="profile-block-action">Block</button>' +
      '<button class="btn btn-outline" id="profile-report-action">Report</button>' +
    '</nav>' : "") +
    '<div class="identity-profile-section"><h3>Published creations</h3>' + creationMarkup + '</div>' +
    '<div class="identity-profile-section"><h3>Recent public posts</h3>' + postMarkup + '</div>' +
  '</section>';
}
