# ATELIER 3D — Critical UX Transformation brief (verbatim from the founder, 13 Dec 2026, ~20:10)

# ATELIER 3D - Critical UX Transformation, Feature Recovery & Mobile Experience

## 01. Current Situation and Immediate Priority

The presentation design is currently very good. Preserve it.

However, the actual platform has become unnecessarily complicated from a user experience perspective.

The product does not clearly expose everything we have built. Important capabilities are difficult to discover, navigation is confusing, and the relationship between different features is not immediately understandable.

There was previously a workflow where users could configure garment details and subsequently create or generate a 3D garment. I cannot find this workflow in the current experience.

This is a critical problem.

Before updating the presentation, capturing live demonstration screenshots, or adding new features, we must fix the actual product.

The current priority is:

1. Simplify the entire user experience.
2. Recover and expose existing core capabilities.
3. Establish a clear end-to-end garment creation workflow.
4. Improve navigation and feature discoverability.
5. Deliver a complete mobile-responsive experience.
6. Verify actual MVP functionality.

Do not work on presentation redesign during this phase.

Do not capture final presentation screenshots until the actual product experience has been improved and verified.

## 02. Your Role

Act as a multidisciplinary team consisting of:

- Principal Product Engineer
- Senior UX Architect
- Senior Interaction Designer
- Fashion Technology Product Specialist
- Creative Director
- Mobile UX Engineer
- Senior Frontend Engineer
- 3D Graphics Engineer

Think independently.

Do not mechanically follow my suggestions if you discover a significantly better solution.

Your responsibility is to understand the existing product, identify its weaknesses, and transform it into an intuitive professional fashion platform.

Do not simply add another navigation item or create another page to solve a discoverability problem.

Rethink the complete experience.

## 03. Understand Our Product Again

ATELIER 3D is GitHub for Fashion.

It connects fashion designers, art directors, models, stylists, educational institutions, and fashion brands through:

- Garment creation.
- Interactive 3D design.
- Collaborative projects.
- AI-assisted creative workflows.
- Design version control.
- Professional review.
- Verified professional contributions.
- Career opportunities.

Our users are primarily creative professionals, not software engineers.

They should not need to understand Git, repository structures, commits, branches, technical asset pipelines, or complex 3D terminology before using our platform.

Translate technical capabilities into understandable fashion-oriented experiences.

The product should feel intuitive to a fashion student who has never used GitHub or professional 3D software.

Advanced functionality should remain available without making the initial experience complicated.

## 04. Mandatory Full Product Audit

Before changing anything, inspect the actual repository and running application.

Review:

- Every existing route.
- Navigation structure.
- Existing components.
- Garment configuration features.
- Garment creation forms.
- 3D generation or conversion logic.
- Existing 3D assets.
- Studio capabilities.
- Material libraries.
- AI integrations.
- Project management.
- Version control.
- Collaboration.
- Professional profiles.
- Brand functionality.
- Database models.
- API endpoints.
- Responsive layouts.

Inspect Git history and previous implementations where available.

Identify functionality that was previously implemented but subsequently removed, disconnected, hidden, or made inaccessible during redesigns.

Pay particular attention to the previous garment detail configuration and subsequent 3D creation workflow.

Trace the complete implementation:

UI → State Management → API → Processing → 3D Output → Studio.

Determine whether the feature:

- Exists and works but is difficult to discover.
- Exists but has become disconnected.
- Exists only in an older implementation.
- Has an incomplete frontend or backend.
- Was removed accidentally.
- Was never fully functional.

Do not assume which situation applies. Verify it.

Recover working implementations wherever possible.

Do not rebuild an existing working capability from scratch.

## 05. UX Simplification Through First Principles

Analyze the entire product through the perspective of a first-time fashion designer.

Ask:

- What is the first thing the user wants to do?
- Where should they start?
- How do they create a garment?
- How do they convert their idea into a 3D representation?
- How do they access the studio?
- How do they collaborate?
- How do they save their work?
- How do they demonstrate their professional experience?

Every important user journey must have a natural starting point, a clear next action, and a meaningful result.

Remove unnecessary decisions.

Remove redundant navigation.

Reduce the number of clicks required to access core capabilities.

Do not expose all available functionality simultaneously.

Use progressive disclosure.

Show users what they need at the current stage of their workflow and reveal advanced controls when appropriate.

Complex engineering must not create a complicated user experience.

## 06. Redesign the Information Architecture

Reevaluate the entire navigation structure.

A potential simplified architecture is:

- Discover
- My Projects
- Studio
- Profile

A prominent Create action should provide direct access to garment creation and project creation.

These are suggestions, not mandatory navigation labels.

Choose a stronger architecture if the existing product requires it.

Avoid excessive navigation items, nested menus, redundant tabs, or multiple entry points that lead to confusingly different experiences.

Users must always understand:

- Where they are.
- What they are working on.
- What they can do next.
- How to return to their project.
- Whether their changes are saved.

Use contextual navigation inside projects and the studio rather than exposing every feature globally.

## 07. Garment Builder - Recover Our Core Creation Experience

This is one of the highest-priority workflows.

The user must be able to start from a garment idea and progressively transform it into an interactive 3D representation.

Do not force the user to import an existing GLB file as the only way to begin designing if our existing garment creation functionality supports another workflow.

Investigate and recover the original garment detail configuration experience.

A potential workflow:

### Stage 1 - Garment Type

Allow the user to choose an available supported garment category.

Examples:

- Jacket
- Shirt
- Hoodie
- Trousers
- Dress
- Coat
- Skirt

Only expose categories that the current system can meaningfully support.

Use visual garment previews rather than text-only selection when appropriate.

### Stage 2 - Garment Details

Allow users to configure the supported garment characteristics.

Potential parameters:

- Silhouette
- Fit
- Collar
- Neckline
- Sleeve type
- Sleeve length
- Garment length
- Pockets
- Closures
- Seams
- Cuffs
- Hem
- Fabric
- Color
- Texture
- Pattern
- Accessories

Do not implement unsupported parameters as decorative controls.

Inspect which parameters the existing implementation actually supports.

Expose functional options and connect them to the generated output wherever possible.

### Stage 3 - Visual Preview

Provide an immediate visual representation of the selected configuration where technically possible.

Users should understand how their decisions affect the garment.

Avoid forcing users to complete a long technical form before seeing any visual feedback.

Use contextual preview images, material thumbnails, garment illustrations, or an actual interactive preview according to the available implementation.

### Stage 4 - Generate 3D

Provide a clear and prominent action to create the 3D garment or its supported 3D representation.

The button must trigger a real processing operation.

Inspect the existing generation architecture before deciding how to implement this action.

Possible implementations may include:

- Parametric garment generation.
- Template-based geometry configuration.
- Existing garment mesh composition.
- Material and texture application.
- AI-assisted generation.
- An existing external generation service.

Choose the appropriate terminology based on the actual technical implementation.

Do not claim that we generate original 3D geometry from arbitrary garment specifications if the system actually modifies predefined garment templates.

The resulting 3D representation must accurately reflect the supported configuration options.

Show genuine processing states, meaningful errors, and recovery options.

### Stage 5 - Open in Studio

After successful generation or configuration, transition naturally into the actual 3D studio.

Preserve:

- Garment configuration.
- Selected materials.
- Colors.
- Textures.
- Project association.
- Contributor identity.

Do not create disconnected experiences where the user configures a garment but the studio opens an unrelated default model.

The same garment must continue through the entire workflow.

### Stage 6 - Save and Continue

Allow the user to save the garment as part of a project, continue editing, create versions, or request professional feedback.

The creation process must produce a real persistent result.

## 08. Make Garment Creation Visually Intuitive

The Garment Builder should not resemble a boring technical form.

Explore an original interaction model appropriate for fashion professionals.

Potential approaches:

- Visual garment category selection.
- Interactive garment anatomy.
- Selecting specific garment regions.
- Contextual configuration controls.
- Material swatch libraries.
- Side-by-side previews.
- Progressive creation stages.
- An expandable AI-assisted composer.
- Live visual feedback.
- Direct transition into the 3D viewport.

For example, selecting a garment sleeve could reveal sleeve-related options rather than showing every garment parameter at once.

This is a creative direction, not a mandatory implementation.

Research and invent a stronger interaction model if appropriate.

Keep the experience visually sophisticated but easy to understand.

## 09. Simplify the 3D Studio

The studio currently risks becoming too complicated for our target audience.

We need professional functionality without the learning curve of complex traditional 3D software.

The 3D garment must remain the primary focus.

Reevaluate:

- Toolbars.
- Sidebar panels.
- Material inspectors.
- Asset browsers.
- Camera controls.
- Version history.
- AI interface.
- Collaboration controls.
- Review tools.
- Save and export actions.

Separate basic tools from advanced tools.

A new user should immediately understand how to:

- Rotate the garment.
- Inspect it.
- Change its color.
- Change supported materials.
- Save changes.
- Request feedback.

Advanced technical properties should be accessible through contextual or expandable controls.

Do not overwhelm the initial workspace with dozens of icons.

Every tool must have an understandable purpose.

Use professionally sourced icons and contextual tooltips.

Do not create inactive tools.

### Studio Layout

Explore:

- A large central viewport.
- Soft floating contextual toolbars.
- Collapsible asset panels.
- A contextual properties inspector.
- An expandable AI Creative Director.
- Compact version controls.
- A clear primary save action.

Reduce persistent interface chrome.

Avoid nested panels inside panels.

The studio should feel spacious, immersive, and professional.

## 10. Simplify GitHub-Inspired Functionality

Our users do not need to learn software engineering vocabulary.

Reevaluate user-facing terminology.

For example:

- Repository → Project or Collection.
- Commit → Save Version.
- Pull Request → Request Review.
- Merge → Approve Changes.
- Issue → Task.
- Contribution → Project Contribution.
- Branch → Design Alternative.

These are suggested translations.

Choose terminology that real fashion professionals understand.

The underlying engineering architecture may continue using technical terminology.

However, the user interface should communicate actions in the language of fashion and creative collaboration.

Make version history primarily visual.

Show garment previews, meaningful changes, contributors, and review status.

Avoid exposing unnecessary technical identifiers.

## 11. Simplify AI Creative Director

AI should not make the platform more complicated.

It should reduce complexity.

The AI experience must be contextual to the user's current task.

When creating a garment, AI should help with garment design decisions.

When editing a material, AI should help with material selection.

When reviewing a collection, AI should analyze the collection against the creative brief.

When building a portfolio, AI may help organize actual contribution evidence.

Avoid forcing users to open a separate AI page for every operation.

Integrate AI assistance at meaningful points inside the existing workflow.

Prefer:

- Visual suggestions.
- Color palettes.
- Material previews.
- Contextual recommendations.
- Short actionable feedback.
- Preview and apply interactions.
- Undoable changes.

Avoid long generic AI messages.

Do not fabricate AI operations or pretend that an action succeeded.

## 12. Preserve the Existing Creative Direction

Our visual direction remains:

**High Fashion Editorial × Soft Premium UI × Immersive 3D Studio.**

Preserve the creative principles of the previously supplied FRISKEY, FRZN, and UNBORDERED references.

Do not replace the existing visual identity with a generic dashboard.

We need UX simplification without losing creativity.

Maintain:

- Professional editorial typography.
- Premium fashion imagery.
- Soft rounded input fields.
- Rounded primary buttons.
- Refined floating controls.
- Consistent professional iconography.
- Intentional spacing.
- Sophisticated motion.
- High-quality 3D garment presentation.

Remove:

- Unnecessary example text.
- Excessive section descriptions.
- Decorative technical terminology.
- Fake statistics.
- Repetitive headings.
- Meaningless badges.
- Unnecessary interface labels.
- Generic AI-generated content.
- Decorative controls without functionality.

Do not use visual complexity to communicate technological sophistication.

Make the technology feel simple.

## 13. Mobile Responsive Experience - Mandatory

Mobile responsiveness is not optional.

The entire platform must be carefully adapted to mobile devices.

Do not implement responsiveness by simply reducing the width of desktop components.

Design an intentional mobile experience for every primary user journey.

Audit the following screen widths:

- 320px
- 375px
- 390px
- 430px
- 768px
- 1024px
- 1440px
- 1920px

Test both portrait and landscape orientations where relevant.

### Mobile Navigation

Create a compact mobile navigation architecture.

Consider a softly rounded bottom navigation bar with a prominent Create action.

Keep primary destinations accessible without requiring users to open multiple nested menus.

Use safe-area insets.

Ensure navigation does not cover important content.

### Mobile Discover

Maintain editorial fashion compositions.

Use appropriately sized imagery.

Avoid shrinking desktop gallery grids into tiny unreadable cards.

Allow intuitive touch interaction and scrolling.

### Mobile Garment Builder

The entire garment configuration workflow must be accessible on mobile.

Use:

- Visual category selection.
- Compact progressive steps.
- Expandable configuration sections.
- Large touch targets.
- Horizontal material swatches where appropriate.
- Sticky or contextual primary actions.
- Full-width visual previews.
- Clear navigation between creation stages.

Ensure the mobile keyboard does not hide important inputs or primary actions.

The user should be able to configure a supported garment, initiate 3D creation, and open the resulting garment on mobile.

### Mobile 3D Studio

Do not squeeze the desktop studio into a mobile viewport.

Develop a dedicated mobile workspace interaction model.

Potential structure:

- Fullscreen or near-fullscreen 3D viewport.
- Minimal top navigation.
- Floating bottom toolbar.
- Expandable bottom sheets.
- Contextual material controls.
- Compact object selection.
- Expandable AI composer.
- Accessible save and review actions.

Support appropriate touch gestures:

- One-finger orbit.
- Two-finger zoom.
- Touch-based panning where supported.
- Tap selection.
- Gesture cancellation.
- Intuitive camera reset.

Prevent gesture conflicts between the 3D canvas, scrolling, and bottom sheets.

Prioritize reliable viewing, material customization, version saving, and review functionality on mobile.

If advanced geometry editing is unsuitable for mobile, explicitly separate it from the supported mobile experience.

Do not pretend that every desktop feature is equally usable on a small screen.

### Mobile Collaboration and Review

Users should be able to:

- Open projects.
- View their tasks.
- Inspect garment versions.
- Read feedback.
- Leave comments.
- Approve or request changes when authorized.
- Review professional contributions.

### Mobile Profile

Professional portfolios should feel like premium fashion portfolios on mobile.

Prioritize actual work, garment imagery, meaningful contribution evidence, and clear professional information.

Avoid excessive metrics and clutter.

## 14. Responsive Engineering Standards

Implement a consistent responsive architecture.

Use appropriate layout primitives, responsive tokens, container queries, and breakpoints where useful.

Do not create dozens of disconnected CSS patches.

Verify:

- No horizontal page overflow.
- No clipped content.
- No overlapping panels.
- No inaccessible controls.
- No broken modal layouts.
- No unreadable typography.
- No accidental scrolling inside the 3D viewport.
- No keyboard obstruction.
- No fixed desktop widths on mobile.
- Appropriate loading and error states.

Use minimum comfortable touch targets, generally around 44px where practical.

Maintain accessibility and sufficient contrast.

Ensure mobile 3D rendering remains responsive.

Adapt rendering quality based on available device capabilities where appropriate.

## 15. UX Research and Modern References

Research actual interaction patterns from:

- https://mobbin.com/
- https://www.figma.com/
- https://www.figma.com/community
- https://linear.app/
- https://www.apple.com/
- https://spline.design/
- https://www.clo3d.com/
- https://www.clo-set.com/
- https://www.adobe.com/products/substance3d.html
- https://motion-primitives.com/
- https://animate-ui.com/
- https://21st.dev/
- https://reactbits.dev/

Research professional creative workflows, mobile editors, contextual tools, progressive disclosure, material selection, and spatial interfaces.

Use these references for underlying interaction principles.

Do not blindly copy their layouts or default visual styles.

Discover additional relevant references independently.

You have creative freedom to propose and implement stronger approaches.

## 16. Remove UX Dead Ends

Audit every primary action in the actual application.

Identify:

- Buttons that lead nowhere.
- Features that cannot be accessed.
- Incomplete creation workflows.
- Forms without meaningful results.
- Empty pages without useful next actions.
- Confusing navigation.
- Unclear save states.
- Missing error recovery.
- Disconnected project data.
- Duplicate functionality.
- Routes accessible only through manually entering a URL.

Fix critical dead ends.

When an operation succeeds, make the resulting state and next available action clear.

When an operation fails, explain the problem concisely and provide a recovery action.

Users must never wonder whether their work was lost.

## 17. Verify the Complete MVP User Journey

The following workflow must be tested through the actual interface:

1. Open ATELIER 3D.
2. Understand the product without additional explanation.
3. Start creating a garment.
4. Select the garment type.
5. Configure supported garment details.
6. Select materials, colors, or textures.
7. Create the supported 3D representation.
8. Open the same garment in the studio.
9. Interact with the garment.
10. Modify a supported property.
11. Save the design.
12. Reopen the saved design after refreshing.
13. Create a new version.
14. Request professional review.
15. Approve a contribution through an authorized account.
16. View the resulting professional portfolio evidence.

Verify the supported workflow on both desktop and mobile.

Do not consider a workflow functional simply because isolated components work independently.

The complete sequence must work as one connected product experience.

If a step depends on functionality that does not yet exist, identify it accurately and implement the minimum reliable solution appropriate for the MVP.

## 18. Real Browser Testing and Visual Evaluation

Run the actual application.

Use available browser automation or browser developer tools.

Test interactions visually, not only through source code inspection.

Capture internal QA screenshots at desktop and mobile sizes.

These screenshots are for UX evaluation, not final presentation assets.

Inspect:

- Navigation.
- Garment creation.
- Garment details.
- 3D generation.
- Studio.
- AI interactions.
- Version history.
- Review.
- Portfolio.

Test first-time user behavior.

If possible, measure:

- Time required to find garment creation.
- Number of interactions required to reach the studio.
- Time required to configure and create a garment.
- Successful completion rate of the primary workflow.
- Mobile viewport performance.

Record actual before-and-after results when measurable.

Do not fabricate usability improvements.

Do not spend excessive time writing artificial tests while leaving visible UX problems unresolved.

Automated validation is useful, but the real running application is our primary source of evidence.

## 19. Execution Priorities

P0 - Recover and expose the garment configuration and 3D creation workflow.

P0 - Simplify navigation and primary user journeys.

P0 - Fix disconnected or hidden functionality.

P0 - Simplify the 3D studio.

P0 - Implement proper mobile responsiveness.

P0 - Verify real end-to-end functionality.

P1 - Refine interaction design and motion.

P1 - Improve contextual AI assistance.

P1 - Optimize mobile rendering performance.

P2 - Additional optional features.

Do not work on P2 capabilities while critical UX problems remain.

Do not redesign the presentation during this phase.

## 20. Independent Product Thinking

I expect you to think beyond this prompt.

Explore the existing system deeply.

Identify problems I may not have noticed.

Challenge unnecessary complexity.

Discover better interaction models.

Research relevant professional products.

Make informed and reversible design decisions independently.

Do not repeatedly ask me to approve routine decisions.

Preserve existing working functionality, product identity, and user data.

Avoid unnecessary architecture migrations.

If the existing architecture prevents a good user experience, improve it proportionately.

Do not stop after producing an audit report or a redesign plan.

Implement the actual improvements.

## 21. Final Deliverable

When the work is complete, provide a concise report containing:

- What UX problems were discovered.
- What existing functionality was recovered.
- Where the garment configuration and 3D creation workflow is now located.
- What the 3D creation feature actually does technically.
- How the new user journey works.
- What changed in the studio.
- What changed on mobile.
- Which primary workflows were verified.
- Which functionality remains incomplete.
- The exact application routes for manual testing.

Provide clear instructions so I can personally test the actual application.

Do not describe incomplete functionality as finished.

## 22. Definition of Done

The task is complete only when:

- A first-time user can understand the product.
- Garment creation is immediately discoverable.
- Garment details can be configured through an intuitive experience.
- The supported 3D creation workflow produces an actual result.
- The resulting garment opens correctly in the studio.
- The studio feels simpler and more professional.
- Navigation is coherent.
- Existing functional features remain operational.
- Mobile users can complete the supported primary workflows.
- No critical responsive issues remain.
- The visual identity remains premium and creative.
- The actual MVP has been manually or automatically verified through the running application.

Our goal is not to hide complexity behind beautiful visuals.

Our goal is to transform complex technology into a simple, intuitive, premium creative experience.

**Simplify the experience without simplifying the product's value.**

**Recover our core capabilities. Make them discoverable. Make them work.**

**Do not touch the presentation until the actual product is ready.**
