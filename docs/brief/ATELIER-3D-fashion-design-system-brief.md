# ATELIER 3D - Fashion Design System & Garment Creation Engine

## 01. Critical Product Context

We have identified a fundamental limitation in our current product.

Currently, when a user clicks "New" to create a project, they can select from a small library of existing garment models or upload an existing 3D model.

After that, they enter the workspace and edit the selected model.

This workflow is useful for 3D artists, but it does not fully address the needs of fashion designers.

A fashion designer should not be required to have an existing 3D model before starting a creative project.

Currently, we are closer to a 3D asset editing platform than a complete fashion design workspace.

We must solve this problem.

ATELIER 3D is GitHub for Fashion.

Our platform must support the entire creative process, starting from a fashion designer's idea and ending with a professional collaborative project and verified contribution.

We need to introduce an actual Fashion Design System into the existing platform.

Do not rebuild the entire application.

Extend and improve the existing architecture.

Preserve all working features.

## 02. Your Role and Independent Thinking

Act as a multidisciplinary team consisting of:

- Principal Product Engineer
- Professional Fashion Designer
- Garment Construction Specialist
- Computational Geometry Engineer
- 3D Graphics Engineer
- Senior UX Architect
- Creative Director
- AI Engineer
- Full Stack Engineer

Do not simply translate the following requirements into frontend components.

Understand how professional fashion designers actually work.

Research fashion design workflows, garment construction, modular geometry, parametric modelling, pattern-making, textile materials, and collaborative creative software.

Challenge my assumptions where appropriate.

You have the freedom to discover and implement superior solutions.

The examples in this document are a starting point, not the limits of your engineering or creative thinking.

## 03. Audit Existing Architecture First

Before implementation, inspect the complete existing repository.

Investigate:

- New Project workflow.
- Existing garment library.
- Existing GLB and glTF assets.
- 3D rendering engine.
- Mesh hierarchy.
- Material system.
- Geometry modification capabilities.
- Existing garment configuration components.
- Previous garment creation implementations.
- Git history.
- Existing AI integrations.
- Project data models.
- Version control.
- Asset storage.
- Workspace state management.
- Collaboration architecture.

Identify whether any garment creation functionality already exists but is hidden, disconnected, incomplete, or removed from the current interface.

Recover existing working implementations rather than unnecessarily rebuilding them.

Inspect actual 3D assets.

Determine whether garment components exist as separate meshes or whether the available models are monolithic assets.

Do not assume that arbitrary garment parts can be modified simply because a model is available in GLB format.

Establish the actual capabilities and limitations of the existing system.

## 04. Research Professional Fashion Technology

Research the workflows and underlying technical approaches of:

- CLO 3D - https://www.clo3d.com/
- Marvelous Designer - https://www.marvelousdesigner.com/
- Browzwear - https://browzwear.com/
- Style3D - https://www.style3d.com/
- CLO-SET - https://www.clo-set.com/
- Adobe Substance 3D - https://www.adobe.com/products/substance3d.html
- Blender - https://www.blender.org/
- Spline - https://spline.design/
- Seamly2D - https://github.com/FashionFreedom/Seamly2D
- FreeSewing - https://freesewing.org/
- GarmentCode - https://github.com/maria-korosteleva/GarmentCode

Investigate:

- Garment construction workflows.
- Parametric garment specifications.
- Modular garment geometry.
- Pattern generation.
- Garment component compatibility.
- 2D-to-3D representation.
- Material systems.
- Mesh deformation.
- Procedural geometry.
- Textile texture application.
- Professional garment review.

Explore additional relevant open-source repositories, current research, and reusable engineering solutions.

Verify their actual technical capabilities, maintenance status, licensing, and compatibility with our current architecture.

Do not blindly install every discovered library.

Reuse mature and appropriately licensed technology wherever possible.

Do not unnecessarily recreate Blender, CLO 3D, or a complete cloth simulation engine.

## 05. Redesign the New Project Experience

The current New Project workflow must be expanded.

When a user clicks "New", provide three meaningful creation methods.

### Create a Design

The primary entry point for fashion designers.

Start with an original garment concept without requiring the user to upload an existing 3D model.

Open the Fashion Design Builder.

### Use a Template

Preserve the existing garment library.

Allow users to start from an available garment template and customize its supported characteristics.

Expand the library with genuinely useful, appropriately licensed garment assets where possible.

### Import 3D

Preserve the existing 3D upload workflow.

Support professional users who already have assets created in Blender, CLO 3D, or other compatible software.

The three creation methods must lead into the same interconnected project ecosystem.

Do not create three disconnected products.

Every garment must become a persistent project asset that can be edited, reviewed, versioned, and included in professional contributions.

## 06. Fashion Design Builder

Create a professional but intuitive fashion design environment.

The designer should be able to construct a garment concept through visual configuration rather than complex technical forms.

Potential garment categories:

- T-shirt
- Shirt
- Hoodie
- Jacket
- Coat
- Dress
- Trousers
- Skirt
- Vest
- Blazer

Only expose categories that have meaningful functional support.

For the hackathon MVP, prioritize a smaller number of exceptionally well-supported garment categories over a large non-functional library.

### Garment Anatomy

Depending on the selected garment category, provide relevant design parameters.

Body:

- Silhouette
- Fit
- Length
- Width
- Shoulder structure
- Hem configuration

Collar and neckline:

- Classic collar
- Stand collar
- Hood
- Crew neck
- V-neck
- Lapel
- Collarless

Sleeves:

- Short sleeve
- Long sleeve
- Sleeveless
- Oversized sleeve
- Sleeve length
- Cuffs

Garment details:

- Pockets
- Zippers
- Buttons
- Closures
- Seams
- Panels
- Decorative elements
- Accessories

Fabric and appearance:

- Material
- Color
- Texture
- Pattern
- Print
- Roughness
- Supported visual fabric properties

These are examples.

Determine which parameters can be implemented accurately and reliably.

Every visible parameter must have a real effect on either the design specification, visual preview, or supported 3D representation.

Clearly communicate which parameters affect geometry, appearance, or documentation.

Do not implement decorative options that claim to modify the garment but have no actual effect.

## 07. Visual Garment Design Experience

Do not build a traditional multi-page technical form with dozens of dropdowns.

The designer should interact with the garment itself.

Explore a garment anatomy-based interaction model.

For example:

When the user selects the collar region, display relevant collar options.

When the user selects the sleeve region, display available sleeve configurations.

When the user selects the garment body, expose silhouette and fit controls.

When the user selects a fabric surface, display materials, patterns, and color options.

Provide a visual design canvas with:

- Front view.
- Back view where supported.
- Garment outline.
- Selectable garment regions.
- Contextual design tools.
- Visual component alternatives.
- Material previews.
- Real-time configuration feedback.
- Undo and redo where practical.

Consider using a combination of:

- 2D technical fashion illustrations.
- SVG-based interactive garment anatomy.
- Procedural garment drawings.
- Live 3D preview.
- Modular component thumbnails.

You are encouraged to invent a better interaction model.

The objective is to make complex fashion design decisions feel intuitive.

A fashion student should understand the interface without extensive training.

## 08. Modular and Parametric Garment Engine

This is the most important engineering requirement.

We need a genuine mechanism for transforming supported garment configurations into interactive 3D representations.

Evaluate the following technical approaches.

### Approach A - Modular Garment System

Construct garments from compatible reusable components.

A jacket may contain:

- Body.
- Left sleeve.
- Right sleeve.
- Collar.
- Hood.
- Cuffs.
- Pockets.
- Closures.
- Hem.
- Decorative panels.

Each component can have:

- Unique asset identifier.
- Mesh geometry.
- Material slots.
- Attachment points.
- Compatibility rules.
- Supported dimensions.
- Transformation metadata.

Allow compatible components to be selected and assembled into a garment.

Ensure consistent coordinate systems, units, scale, orientation, normals, UV mapping, attachment points, and topology requirements.

Avoid visibly disconnected geometry, overlapping components, incorrect proportions, and unrealistic floating parts.

### Approach B - Parametric Garment Geometry

Investigate whether supported garment characteristics can be represented through parameters.

Examples:

- Body length.
- Body width.
- Sleeve length.
- Shoulder width.
- Garment volume.
- Collar dimensions.
- Fit proportions.

Potential techniques include:

- Morph targets.
- Controlled mesh deformation.
- Procedural geometry.
- Parametric pattern generation.
- Geometry interpolation.
- Existing computational garment libraries.

Choose techniques appropriate for the existing assets and rendering engine.

Do not distort meshes arbitrarily without respecting garment structure.

### Approach C - Pattern-Based Garment Construction

Research existing open-source approaches to:

- 2D garment patterns.
- Pattern panels.
- Seam definitions.
- Sewing relationships.
- Garment assembly.
- Cloth simulation.

Evaluate their feasibility for future development or immediate integration if mature reusable solutions exist.

Do not spend the entire hackathon rebuilding professional cloth physics.

### Architecture Decision

Evaluate these approaches based on:

- Implementation feasibility.
- Actual visual quality.
- Available assets.
- Existing infrastructure.
- Extensibility.
- Browser performance.
- Mobile performance.
- Reliability.
- Time constraints.

A hybrid modular and parametric approach may be appropriate.

However, select the strongest solution independently.

Document the actual implementation accurately.

If we generate a garment from predefined components, call it modular or parametric garment creation.

Do not claim arbitrary AI-based 3D generation or physically accurate garment simulation unless these capabilities actually exist.

## 09. Garment Specification as the Source of Truth

Introduce a structured garment specification that represents the designer's creative decisions.

A conceptual specification may contain:

- Garment category.
- Base template.
- Silhouette.
- Body parameters.
- Selected collar.
- Sleeve configuration.
- Pockets.
- Closure.
- Material assignments.
- Color configuration.
- Texture references.
- Pattern references.
- Component identifiers.
- Designer notes.
- Project association.
- Contributor identity.
- Version information.

The exact data structure should be determined after inspecting the current architecture.

The specification must not exist independently from the rendered garment.

The 2D design preview, 3D representation, workspace state, version history, and professional contribution should reference the same persistent garment entity.

When a designer modifies a supported parameter, the relevant representation must update consistently.

When the garment is reopened, its configuration must be restored correctly.

Avoid multiple disconnected sources of truth.

## 10. From Design to 3D

Introduce a clear primary action:

"Create 3D Garment"

Or a more accurate and intuitive label based on the actual implementation.

The workflow must be:

1. User creates a garment design.
2. User selects supported garment components and parameters.
3. System validates compatibility.
4. System constructs the supported 3D representation.
5. Materials and appearance are applied.
6. The generated garment becomes a persistent project asset.
7. The user enters the existing 3D workspace.
8. The exact same garment is loaded.

The process must not open an unrelated default jacket after generation.

The generated representation must reflect the user's supported design choices.

Implement meaningful processing states and error recovery.

Do not use artificial loading animations to simulate operations that do not exist.

Where technically appropriate, support returning from the 3D workspace to the garment configuration without losing work.

## 11. Evolve the Existing Workspace

The existing workspace must evolve from a 3D asset editor into a professional fashion creation environment.

Evaluate the following connected work modes.

### Concept

- Moodboard.
- Reference images.
- Sketches.
- Collection direction.
- Creative brief.
- Designer notes.

### Design

- Garment anatomy.
- Silhouette.
- Component configuration.
- Garment details.
- Supported dimensional parameters.

### Materials

- Fabrics.
- Colors.
- Textile patterns.
- Prints.
- Texture previews.
- Material assignments.

### 3D Studio

- Interactive garment.
- Orbit and zoom.
- Object and garment region selection.
- Supported geometry modifications.
- Material editing.
- Lighting and visual presentation.
- Version comparison.

### Review

- Design annotations.
- Art director feedback.
- Review requests.
- Approval.
- Contribution history.

These do not necessarily need to become separate pages.

Design the most intuitive information architecture.

Consider contextual modes, progressive disclosure, floating toolbars, and collapsible panels.

Do not expose all controls simultaneously.

Preserve the large central 3D viewport.

Professional capability should not result in an unnecessarily complicated interface.

## 12. Role-Based Creative Collaboration

Different professionals must have meaningful ways to contribute to the same project.

### Fashion Designer

Creates concepts, garment specifications, silhouettes, and design details.

### Textile Designer

Creates and applies textile patterns, prints, materials, and colorways.

### 3D Artist

Works on garment geometry, imported assets, component compatibility, and visual quality.

### Stylist

Organizes garments, accessories, color combinations, and collection looks.

### Art Director

Defines creative direction, evaluates alternatives, provides feedback, and approves work.

### Technical Designer

Documents supported garment specifications, construction notes, and measurements.

### Model

Contributes fitting observations, presentation feedback, and relevant project content.

Do not create artificial roles that only change a profile badge.

Reuse the current collaboration architecture.

For the MVP, prioritize the roles and operations that can be implemented meaningfully.

Every professional contribution must remain associated with the actual project and contributor.

## 13. AI-Assisted Fashion Design

Integrate AI into the garment creation process, not only the existing chat experience.

Allow AI to assist with:

- Translating creative ideas into supported garment specifications.
- Understanding uploaded sketches and visual references.
- Suggesting available garment components.
- Recommending colors and materials.
- Exploring alternative silhouettes.
- Evaluating collection consistency.
- Identifying missing design details.
- Reviewing a garment against a creative brief.

Example user request:

"Create an oversized contemporary Uzbek streetwear jacket with a stand collar, long sleeves, dark denim, and contrasting adras textile panels."

AI should interpret the request and propose a structured configuration using the capabilities and available assets of our actual engine.

Validate AI-generated parameters against the supported garment schema.

Present the proposed configuration to the designer.

Allow them to preview, modify, accept, or reject the suggestions.

Do not allow AI to invent nonexistent garment components or unsupported material properties.

AI must not claim a physically accurate garment fit based only on visual appearance.

Prefer interactive results over long text responses.

## 14. Material and Fabric Library

Improve the existing material system where necessary.

Create a professional material selection experience using visual fabric swatches and texture previews.

Potential material categories:

- Cotton.
- Denim.
- Linen.
- Silk.
- Wool.
- Leather.
- Knitwear.
- Synthetic fabrics.
- Adras.
- Atlas.

Use appropriately licensed texture assets.

Maintain consistent texture scale and visual quality.

Explore suitable resources:

- https://ambientcg.com/
- https://polyhaven.com/
- https://www.blenderkit.com/

Check individual asset licenses and access requirements before integrating them.

Distinguish between visual PBR material properties and actual textile physical properties.

Do not claim accurate drape, elasticity, weight, or manufacturing behavior unless these are supported by a validated simulation system.

Where possible, allow different garment regions to have different materials.

For example:

- Denim body.
- Adras sleeves.
- Contrasting collar.
- Different pocket material.

This is particularly valuable for fashion designers because it allows meaningful creative variation beyond changing the color of an entire garment.

## 15. Design Versions and Proof of Skill

The new creation engine must integrate with our existing GitHub-inspired functionality.

Store meaningful design evolution.

A version should preserve the supported state of:

- Garment specification.
- Component configuration.
- Geometry parameters.
- Materials.
- Colors.
- Textures.
- Asset references.
- Relevant design notes.

Users should be able to:

- Save a design version.
- Compare versions visually.
- Reopen previous versions.
- Restore supported previous configurations.
- Request professional review.
- Attribute contributions.

A professional contribution must represent meaningful creative work rather than a random activity counter.

Example:

A fashion designer creates the initial garment concept.

A textile designer adds a custom pattern.

A 3D artist refines the garment representation.

An art director reviews and approves the design.

Each contribution should become part of the corresponding professional profile.

Do not fabricate completed tasks, reviews, or achievements.

## 16. Technical Specifications

Where practical, introduce a lightweight garment specification document generated from actual project data.

Potential information:

- Garment name.
- Front and back views.
- Design description.
- Selected components.
- Materials.
- Colorways.
- Supported measurements.
- Construction notes.
- Version.
- Contributors.

Allow the designer to review or export the specification using appropriate existing functionality.

Clearly distinguish this lightweight design specification from a fully validated manufacturing-ready tech pack.

Do not claim production readiness without accurate patterns, measurements, construction details, grading, and professional validation.

This feature should support the professional workflow without distracting from the primary MVP.

## 17. UI and Creative Direction

Preserve our established visual identity:

High Fashion Editorial × Soft Premium UI × Professional Creative Workspace.

Continue using our previous FRISKEY, FRZN, and UNBORDERED references.

The new Garment Builder must not look like a generic admin panel or standard HTML form.

Requirements:

- Large garment-focused visual canvas.
- Professionally selected typography.
- Real fashion-oriented visual assets.
- Minimal functional copy.
- Soft rounded input fields.
- Rounded primary buttons.
- Contextual floating toolbars.
- Visual material selection.
- Refined spacing.
- Intentional motion.
- Consistent color system.
- Professional iconography.

Inspect existing local fonts and icon assets.

Use accessible Figma resources or verified open-source alternatives.

Do not blindly introduce default fonts, default icons, emojis, or untouched component-library styling.

Avoid:

- Unnecessary sample text.
- Fake statistics.
- Decorative technical terminology.
- Excessive cards.
- Redundant section headings.
- Generic AI interface patterns.
- Inactive tools.
- Complicated navigation.

Use the existing design system wherever it meets our quality standards.

Improve shared design tokens rather than adding disconnected styling.

## 18. Mobile Experience - Mandatory

The new Fashion Design Builder and existing workspace must support mobile devices.

Do not simply shrink desktop layouts.

Design an intentional mobile creative workflow.

### Mobile New Project

The user can choose:

- Create a Design.
- Use a Template.
- Import 3D.

### Mobile Garment Builder

Provide:

- A prominent garment preview.
- Selectable garment regions.
- Contextual bottom sheets.
- Visual component selection.
- Horizontal fabric swatches.
- Accessible color controls.
- Collapsible advanced settings.
- A clear primary creation action.

The user should be able to configure supported garment details without navigating through dozens of screens.

### Mobile 3D Studio

Provide:

- Large interactive viewport.
- Touch orbit and zoom.
- Contextual bottom toolbar.
- Expandable properties panel.
- Material selection.
- Version saving.
- Review functionality.

Avoid placing multiple permanent sidebars around the mobile viewport.

Prevent gesture conflicts between the canvas and surrounding UI.

Adapt rendering quality to mobile device capabilities.

Ensure stable behavior at:

- 320px.
- 375px.
- 390px.
- 430px.
- 768px.
- 1024px.
- Desktop resolutions.

Test the actual user journey in mobile-sized browsers and physical devices where available.

## 19. Performance and Engineering Quality

Inspect the actual rendering pipeline before adding computational complexity.

Optimize:

- Asset loading.
- Geometry reuse.
- Texture memory.
- Material reuse.
- Component caching.
- Asynchronous processing.
- Scene updates.
- Mobile rendering.
- State persistence.
- Version storage.

Avoid unnecessary full-scene reconstruction when changing a material or a single supported garment parameter.

Use appropriate mesh and material lifecycle management.

Dispose of unused GPU resources correctly.

Validate imported assets and generated configurations.

Preserve project permissions and existing user data.

Do not introduce unnecessary architecture migrations or new infrastructure without a meaningful engineering reason.

## 20. Hackathon MVP Scope

Our immediate goal is not to compete with the entire functionality of CLO 3D.

Our goal is to demonstrate that a fashion designer can start with an idea and create an individual interactive garment representation without previously owning a 3D model.

Prioritize:

P0 - Audit and recover existing garment creation functionality.

P0 - Add Create a Design to the New Project experience.

P0 - Functional visual Garment Builder.

P0 - At least one visually excellent and genuinely configurable garment category.

P0 - Actual modular or parametric 3D creation.

P0 - Region-specific material customization where supported.

P0 - Integration with the existing workspace.

P0 - Project persistence and design versioning.

P0 - Mobile responsiveness.

P0 - End-to-end functional testing.

P1 - Additional garment categories.

P1 - AI-assisted garment configuration.

P1 - Moodboard and sketch integration.

P1 - Extended professional material library.

P1 - Lightweight garment specification export.

P2 - Full professional pattern editor.

P2 - Physically accurate cloth simulation.

P2 - Advanced garment fitting and manufacturing workflows.

You may change these priorities if the existing implementation already provides certain capabilities or if a better engineering approach is discovered.

Prioritize actual functionality over feature count.

## 21. Flagship Live Demo

Prepare one connected demonstration project.

Suggested collection:

URBAN HERITAGE - Contemporary Uzbek Fashion.

Demonstration workflow:

1. Click New.
2. Select Create a Design.
3. Choose a supported garment category.
4. Configure the garment silhouette.
5. Modify a supported collar option.
6. Modify supported sleeves or garment components.
7. Select different materials for supported garment regions.
8. Apply an Uzbek textile-inspired pattern where licensed assets are available.
9. Create the 3D garment.
10. Open the resulting garment in the actual workspace.
11. Rotate and inspect it.
12. Modify its material or another supported property.
13. Save a new design version.
14. Compare the design evolution.
15. Request professional review.
16. Show the resulting project contribution.

This workflow must use real application state.

The selected garment details must be reflected in the resulting model wherever supported.

Do not substitute an unrelated pre-existing garment.

Do not simulate professional contributions.

The demonstration must prove that we are building a fashion creation platform, not simply a 3D model viewer.

## 22. Test the Actual Product

Run the application and verify the complete workflow using real browser interactions.

Test:

- All three New Project creation methods.
- Garment component selection.
- Compatibility validation.
- Visual preview updates.
- Supported geometry changes.
- Material assignments.
- 3D generation.
- Transition into Studio.
- Persistence after refresh.
- Version restoration.
- Collaboration and review.
- Professional contribution attribution.
- Desktop responsiveness.
- Mobile responsiveness.
- Error handling.
- Rendering performance.

Use Playwright or other available browser automation where appropriate.

Inspect actual rendered screenshots.

Evaluate both engineering correctness and visual quality.

Do not consider the implementation complete simply because the application compiles.

## 23. Independent Research and Execution

You have creative and engineering authority.

If you discover a more powerful open-source garment architecture, evaluate and integrate it where appropriate.

If our existing assets are unsuitable for modular construction, investigate alternatives.

If procedural generation provides stronger results, use it.

If the proposed interaction model is unnecessarily complicated, simplify it.

If existing functionality can solve the problem more effectively, reuse it.

Do not ask for approval regarding routine reversible implementation decisions.

Do not perform destructive operations, overwrite important user assets, or introduce paid dependencies without authorization.

Maintain a concise decision log containing actual technical findings, selected technologies, rejected alternatives, and known limitations.

Do not spend excessive time generating documentation.

Proceed with implementation.

## 24. Final Deliverables

Provide:

- The implemented Fashion Design System.
- An improved New Project experience.
- A working visual Garment Builder.
- Actual supported garment creation.
- Integration with the existing 3D workspace.
- Persistent garment specifications.
- Design version integration.
- Mobile-responsive workflows.
- Verified end-to-end functionality.

Include a concise technical report explaining:

- What existed before.
- What was recovered.
- What was added.
- How garments are constructed.
- Which design parameters actually modify geometry.
- Which parameters affect materials or specifications only.
- Which open-source resources were used.
- Which features remain incomplete.
- How to manually test the entire workflow.

Do not modify the presentation until this workflow is genuinely functional.

Do not capture final presentation screenshots until the product has been verified.

## 25. Definition of Done

The task is complete when a fashion designer can enter ATELIER 3D without an existing 3D model, configure an individual garment, create its supported interactive 3D representation, refine it in the workspace, save its evolution, collaborate with other professionals, and establish evidence of their creative contribution.

The product must remain intuitive, premium, visually creative, and mobile-responsive.

We are not simply adding another feature.

We are establishing the missing foundation of ATELIER 3D.

**From 3D Asset Editing to Fashion Creation.**

**From Creative Ideas to Interactive Garments.**

**From Creative Work to Professional Experience.**

Research deeply. Think independently. Reuse mature technology. Implement real functionality. Protect the existing product. Deliver an exceptional user experience.
