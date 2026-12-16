# Strimmer Product Blueprint

**Status:** Working product specification, based on the founder's written requirements dated 16 December 2026. The visual wireframe is still pending.

## Product principle

Strimmer is one connected social, creator, commerce, education, business, religion and entertainment platform. There is one main home feed. Content published through any Strimmer feature can appear in that feed according to relevance, moderation and user visibility settings. Feature-specific account badges identify the publisher's account type; the features do not create separate social home feeds.

## Main experience

- Unified home feed for posts and published content from all Strimmer areas.
- Account identity badges (for example Study, Business, Religion, Artist, Creator) appear beside the account name where relevant.
- Profiles, Pages, discovery, groups, messages, notifications, search, settings and Creator Studio remain connected to the same identity and feed.
- Users should be able to publish eligible content from the relevant feature and have it appear in the unified feed without duplicating the post.

## Feature areas

### 1. Art bidding / auction marketplace

- An artist lists an artwork for auction and chooses the starting price.
- Standard auction duration: one month.
- Buyers place bids; the highest valid bid at the closing time is the winning bid.
- Seller share: 80% of the final sale price. Strimmer platform fee: 20%.
- The artwork listing, bid history, auction closing time, winner, payment state and ownership record must be auditable.
- A completed, paid sale should generate a sale agreement for both buyer and seller.
- Both parties sign using a touch-friendly signature pad. Each party receives a copy of the agreement.
- The artwork should be included in the agreement as an exhibit, with a stable reference to the original listing and a retained copy/hash where technically appropriate.
- Ownership/copyright transfer must be explicit in the listing terms and signed agreement. A sale of an artwork does not automatically transfer every copyright right unless the seller expressly agrees to the defined transfer. The agreement must state the rights transferred, effective date, territory, permitted uses and any rights retained.
- Do not mark ownership transferred until payment is confirmed and required signatures/acceptance are complete.
- Auction anti-abuse requirements: bid validation, bid timestamps, immutable bid history, closing-time rules, fraud checks, payment deadline, failed-payment handling, cancellation/dispute process and seller identity verification.
- “Live/offline” is retained as the founder's label; confirm whether it means users can bid while the seller is offline, auctions can be hosted live, or both.

### 2. Strimmer Study

Study account categories and intended age ranges:
- Strimmer Kids: 5–12.
- Strimmer Teenager: 13–18.
- Strimmer Youth: 19–21.
- Strimmer Adult: 22 and above.

Study content is published into the unified home feed with the appropriate Study badge. Build age-appropriate discovery, access, moderation and privacy controls. Accounts for children require appropriate parental/guardian consent and child-safety protections; do not expose children's personal details or enable unrestricted adult contact.

### 3. Strimmer Business

Two business stages:
- **Upcoming Business:** developing or not-yet-registered businesses, including small shops and informal ventures.
- **Uprising Business:** registered businesses.

Business onboarding should present an occupation/industry directory, let the applicant select relevant categories and display the corresponding application form. Collect only information needed for the selected business type. Registered-business status requires a verification workflow and evidence; do not treat a self-selected label as proof of registration.

Business accounts publish to the unified feed with a Business badge.

### 4. Strimmer Religion

- Support multiple religious communities and account identities without assuming one religion is the default.
- Integrate a Bible reading experience.
- Churches and other eligible religious organizations can host live sessions and publish videos and shorts.
- Religious content appears in the unified feed with a Religion badge.
- Provide moderation, reporting and community-safety controls.

### 5. Shorts

- Upload and publish short-form video.
- Published shorts appear in the unified feed and can also be discovered through the Shorts feature.
- Support creator attribution, captions, moderation, privacy and accessibility.

### 6. Strimmer Live Studio

A creator/broadcaster workspace for preparing and hosting live broadcasts. Define supported streaming modes, audience controls, moderation, recording, replay and access rules before production implementation.

### 7. Strimmer Short Dramas

A home for episodic short-form drama productions, creator pages, episodes, series metadata and discovery. Published episodes can appear in the unified feed.

### 8. Strimmer Moviebox

A movie and longer-form video area with catalog metadata, creator/studio attribution, playback, access controls and rights-management. Only content the uploader has rights to distribute may be published.

### 9. Strimmer Personal Card

- Users can request different types of Strimmer-issued personal cards.
- Cards are produced and physically delivered to the user.
- Card types, eligibility, identity checks, fees, delivery coverage, fulfilment partners and privacy requirements need a separate specification.
- Never display sensitive card numbers or identity details publicly.

### 10. Live Class

- Any eligible user can create a live class.
- Strimmer generates a unique invitation/join link for the host to share.
- Include host controls, participant admission, moderation, scheduling, privacy and abuse prevention.
- Consider recording/consent and child-safety requirements, especially for classes involving minors.

### 11. Rules and Regulations

A clear, searchable policy centre covering community rules, creator rules, marketplace terms, auction terms, payments, copyright, privacy, safety and enforcement.

### 12. About Strimmer and Founder

A public About area explaining the platform, its purpose, ownership and founder biography using founder-approved information.

### 13. Help Centre

Searchable help articles, troubleshooting, account support, reporting and contact/support request workflows.

### 14. Advanced Settings

A comprehensive settings area for account/profile, privacy, security, notifications, accessibility, content preferences, blocked users, devices/sessions and feature-specific preferences.

### 15. Pages

Public or organization/creator Pages with identity, description, posts, media, followers, roles/permissions and analytics as appropriate. Page content also enters the unified feed.

### 16. Marketplace

The founder's description currently ends mid-sentence: “where all users will see their works which they've set price for and where…” The remaining marketplace requirement must be supplied before finalizing this feature. Existing marketplace listings for ebooks, stories, artwork, audio and music remain in scope.

## Shared platform requirements

- One user identity across all features, with account type/category badges.
- Unified content/feed model with a content type, source feature, author, visibility, moderation state and publication state.
- Role-based access for users, page admins, business verifiers, moderators and platform administrators.
- Strong row-level security and server-side validation for all money, bids, ownership, card and verification actions.
- Upload validation, malware/content checks, copyright reporting and moderation.
- Accessibility, responsive layouts and touch-friendly controls.
- Audit logs for auctions, payments, signatures, ownership transfers, business verification and card fulfilment.
- Do not represent demo UI as live payment, bidding, streaming, verification or legal transfer functionality.

## Delivery approach

1. Confirm the complete wireframe and finish the missing Marketplace sentence.
2. Establish shared account types, badges and content/feed foundations without breaking existing accounts.
3. Build the auction and marketplace data model, payment lifecycle and agreement workflow.
4. Build Study, Business and Religion onboarding/content modules.
5. Build Shorts, Live Studio, Short Dramas, Moviebox and Live Class.
6. Build Personal Cards, Pages, Rules, About, Help Centre and advanced settings.
7. Test security, accessibility, performance, moderation and production deployment feature by feature.

## Open decisions

- Complete the Marketplace description.
- Clarify “Bid live/offline”.
- Define whether Study age bands are self-declared, parent-managed or verified, and the exact parental controls.
- Define the supported religions and the scope of the Bible integration; do not assume exclusive religious affiliation.
- Define the Personal Card types and whether they are identity, membership, payment or access cards.
- Define auction payment deadline, minimum bid increment, reserve price option, tie handling and refund/dispute rules.
- Define exactly which copyright/license rights transfer in each art sale.
- Provide the visual wireframe images when available.
