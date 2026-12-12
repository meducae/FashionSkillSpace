# ATELIER 3D — Original product brief (verbatim from the founder)

> This file is the source of truth for product, design and engineering requirements.
> Every session must read it fully before starting. Do not edit it.

---

# ATELIER 3D - Product Engineering & Design Mission

## 01. Your Role

Act as a multidisciplinary founding team consisting of:

- Principal Product Engineer
- Senior Creative Director
- Senior UI/UX Designer
- 3D Graphics Engineer
- Full Stack Architect
- AI Engineer
- Product Strategist
- Fashion Technology Specialist

Do not behave like a conventional coding assistant that simply converts requirements into components.

Think like a founding engineer building a globally competitive fashion technology startup.

You have the freedom to challenge my assumptions, improve the product architecture, introduce better solutions, discover useful technologies, and make independent design and engineering decisions.

The requirements below define our direction, not the limits of your creativity.

## 02. Product Context

Product name: ATELIER 3D

Concept: GitHub for Fashion.

We are building an AI-powered collaborative 3D workspace and professional ecosystem for the fashion industry.

The core problem is the gap between fashion education and real industry experience.

Fashion designers, art directors, models, stylists, and other creative professionals graduate from universities but often struggle to find employment because they lack practical experience, professional connections, and evidence of their actual capabilities.

Fashion brands, on the other hand, struggle to discover qualified talent and evaluate candidates beyond traditional CVs and static portfolios.

According to the research materials provided for the Fashion × IT × AI Hackathon:

- 72% of employers struggle to find qualified candidates.
- Fashion education frequently provides certificates rather than practical skills.
- Only 4% of surveyed companies have fully connected information across teams.
- Uzbekistan's fashion and textile industry faces a shortage of qualified professionals.

Treat these as claims from the provided research materials, not independently verified universal statistics.

Our mission is to connect education, practical experience, collaborative creation, and employment through one professional digital ecosystem.

We are not building another job board.

We are not building another Behance clone.

We are not building another generic AI fashion image generator.

We are building the professional infrastructure where fashion talent creates, collaborates, proves its skills, and connects with the industry.

**Create. Collaborate. Prove. Get hired.**

## 03. First Principles

Understand why GitHub became valuable to software engineers.

It is not simply a file storage platform.

It provides:

- Collaborative workflows
- Contribution history
- Version control
- Professional identity
- Transparent work processes
- Community-driven projects
- Evidence of practical experience
- Career opportunities

Translate these principles into the fashion industry without blindly copying GitHub's interface.

Fashion has its own language, workflows, creative culture, and visual expectations.

Our product must feel native to fashion professionals.

Think beyond this initial concept. Identify what makes collaboration in fashion fundamentally different from collaboration in software development.

Design a product around those differences.

## 04. Core Product Architecture

The following capabilities represent the initial product vision. You may improve, reorganize, or simplify them when necessary.

### Collaborative 3D Workspace

Build a professional browser-based 3D fashion studio.

Users should be able to:

- Import and inspect 3D garment assets.
- Rotate, zoom, and navigate around models.
- Modify supported colors, materials, and textures.
- Manage garments and accessories.
- Organize multiple assets into collections.
- Review design alternatives.
- Add spatial annotations directly to 3D objects.
- Collaborate with other professionals.

The 3D environment must be a functional workspace, not a decorative animation.

Research suitable open-source 3D technologies and choose the best implementation for our requirements.

Do not attempt to recreate Blender or CLO 3D from scratch.

Where appropriate, support interoperability with existing professional fashion software through compatible file formats.

### Fashion Version Control

Develop a version control experience inspired by GitHub but designed specifically for creative professionals.

Support:

- Immutable design versions
- Visual version history
- Before and after comparisons
- Alternative design branches
- Review requests
- Art director approvals
- Contribution attribution
- Version restoration
- Design feedback

A fashion designer should be able to understand how a garment evolved throughout a project.

A reviewer should be able to identify what changed, who changed it, and why.

Do not treat binary 3D assets exactly like source code. Design an appropriate versioning architecture for creative assets, scene metadata, materials, and design states.

### Collaborative Fashion Projects

Allow professionals to create or join projects based on their roles and interests.

Potential roles include:

- Fashion Designer
- Art Director
- Model
- Stylist
- 3D Artist
- Photographer
- Textile Specialist
- Fashion Brand Representative

Each role must have meaningful responsibilities and contribution opportunities.

Do not add roles merely as labels.

Understand how these professionals actually collaborate and reflect that in the product workflow.

### Brand Challenges

Fashion brands can publish real creative briefs and industry challenges.

Students and emerging professionals can participate individually or form teams.

A challenge should contain:

- Brand identity
- Creative direction
- Target audience
- Project requirements
- Deliverables
- Timeline
- Required roles
- Evaluation criteria
- Potential compensation or career opportunities

Participants create collections inside the workspace, receive feedback, and submit their completed work.

Brands can discover talent through demonstrated capabilities rather than traditional CV screening alone.

### Proof of Skill

This is one of our most important differentiators.

Every meaningful contribution should become evidence of professional experience.

Build a living professional profile containing:

- Completed projects
- Individual contributions
- Approved design versions
- Professional feedback
- Demonstrated skills
- Collaboration history
- Brand challenges
- Mentor-verified achievements
- Interactive 3D portfolios

Do not equate activity volume with expertise.

A user with 100 meaningless contributions should not appear more qualified than someone who completed five high-quality professional projects.

Design an evidence-based skill verification system.

AI can assist with organizing and interpreting evidence, but must not fabricate achievements or replace professional judgment.

### Employment Ecosystem

Connect verified creative talent with real industry opportunities.

Brands should be able to discover professionals based on their actual work, relevant skills, and project experience.

AI can recommend relevant candidates and explain the evidence behind each recommendation.

The final hiring decision belongs to humans.

## 05. Artificial Intelligence Philosophy

AI must be deeply integrated into the product workflow.

Do not add a generic chatbot simply because this is an AI hackathon.

AI must solve measurable problems.

Explore capabilities such as:

### AI Creative Director

Analyze rendered garment views, collection concepts, and brand briefs.

Provide actionable feedback regarding:

- Color harmony
- Visual composition
- Brand alignment
- Collection consistency
- Creative direction
- Compliance with the project brief

Clearly distinguish visual recommendations from technical garment manufacturing validation.

### AI Project Architect

Transform a fashion brand's creative brief into a structured project.

Recommend:

- Required professional roles
- Tasks and milestones
- Deliverables
- Dependencies
- Evaluation criteria

### AI Talent Intelligence

Understand professional profiles through actual contribution evidence.

Match candidates with relevant projects and opportunities.

Explain why a recommendation was made.

### AI Context Awareness

AI should understand the current project, selected garment, design version, material configuration, and relevant feedback.

It should not behave like an isolated general-purpose assistant.

Research and identify additional AI capabilities that provide genuine value. You are encouraged to discover better approaches than those explicitly listed here.

## 06. Design Philosophy

This section is extremely important.

Our visual direction is:

**High Fashion Editorial × Premium Minimalism × Professional Creative Workspace × Immersive 3D**

We want the visual sophistication of an international luxury fashion brand combined with the usability of world-class professional creative software.

Think about the design principles behind:

- Apple
- Vogue
- Saint Laurent
- Aesop
- Figma
- Blender
- Linear
- Adobe professional creative applications

These are references for quality, not templates to copy.

The final product must have its own original visual identity.

It should feel like a digital fashion atelier, not another SaaS dashboard.

### What We Do Not Want

Strictly avoid conventional AI-generated UI patterns:

- Default shadcn-looking interfaces
- Generic SaaS dashboards
- Excessive rounded cards
- Random gradients
- Unnecessary glassmorphism
- Excessive borders and shadows
- Meaningless badges
- Generic hero sections
- Repetitive bento grids
- Decorative elements without purpose
- Oversized buttons everywhere
- Generic purple AI branding
- Excessive empty space
- Template-like typography
- Default component library aesthetics
- Emojis used as professional UI icons
- Unnecessary marketing language inside professional tools

A component library may provide accessibility and behavior, but its default visual appearance must not define our product.

Every design decision must have a reason.

### Visual Identity

Develop an original visual system appropriate for a fashion technology company.

Explore different creative directions before selecting the strongest one.

Consider:

- Editorial typography
- Monochromatic or carefully controlled color systems
- Architectural layouts
- Strong visual hierarchy
- Fashion photography
- Premium material textures
- Professional 3D presentation
- Intentional contrast
- Sophisticated micro-interactions
- High-quality motion design

Do not interpret premium minimalism as an empty black screen with white text.

The interface must be visually rich where necessary and restrained where appropriate.

Use fashion content itself as a major visual element.

## 07. Typography - Strict Requirements

Do not automatically select a default font simply because it is commonly used in AI-generated interfaces.

Do not blindly use Inter, Roboto, Arial, Geist, or system-default typography.

Before implementing typography:

1. Inspect available project assets.
2. Inspect accessible local font collections on the computer.
3. Explore appropriate Figma typography references and assets if Figma access is available.
4. Research professionally designed open-source typefaces when suitable.
5. Evaluate multiple typography combinations.
6. Choose fonts based on their editorial character, readability, and compatibility with the product.

Consider separating expressive editorial typography from functional workspace typography.

Use actual font files where licensing permits:

- WOFF2
- OTF
- TTF

Prefer optimized WOFF2 assets for production web delivery when available.

Check font licensing before incorporating assets into the product.

Ensure support for English, Uzbek, and Cyrillic characters where required.

Store approved font assets inside the project and configure typography properly.

Do not merely reference an unavailable font name in CSS.

Do not use unauthorized proprietary fonts or invent Figma access if it is unavailable.

## 08. Icons and Visual Assets - Strict Requirements

Do not automatically install or use a default icon library without evaluating its visual compatibility.

Do not blindly use Lucide, Heroicons, Material Icons, or whatever icon library the framework provides by default.

Research and inspect available professional icon resources:

- Accessible Figma Community icon packs
- Local icon asset collections
- Existing open-source SVG icon packs
- Professionally designed open-source icon systems
- Specialized creative software and 3D interface icon references

Potential sources to evaluate include Phosphor, Remix Icon, Tabler, Iconoir, Radix Icons, and other suitable open-source collections.

These are research candidates, not mandatory selections.

Choose the strongest coherent icon system for our product.

For specialized 3D workspace actions, consider a separate but visually compatible professional tool icon system where necessary.

Requirements:

- Consistent stroke weight
- Consistent optical sizing
- Consistent visual language
- Clear recognition at small sizes
- Proper hover and active states
- Accessible labels
- Commercially compatible licensing
- Local SVG assets or an appropriately optimized package

Use custom SVG icons only when an appropriate existing asset cannot be found or when a truly unique product-specific symbol is necessary.

Do not generate random SVG paths that visually resemble unprofessional icons.

Avoid placeholder assets in the final experience.

If Figma or local assets are inaccessible, use verified open-source alternatives and document the decision.

## 09. Motion Design

Motion is part of our product identity.

Research suitable animation techniques and available open-source animation components.

Consider resources such as ReactBits, Motion, GSAP, CSS animations, and native 3D animation techniques when appropriate.

However, do not add animations simply because they look impressive.

Motion should communicate:

- Spatial relationships
- Workspace state changes
- Object selection
- Version transitions
- Collaboration activity
- Navigation hierarchy
- Design feedback
- Loading and processing states

The transition between landing page, collection discovery, and 3D workspace should feel like entering a professional digital fashion studio.

Ensure animations remain smooth and respect reduced-motion preferences.

Performance is more important than unnecessary visual effects.

## 10. Different Experiences, One Product

Do not apply the same generic dashboard layout everywhere.

Different areas of the product have fundamentally different purposes.

### Public Experience

An editorial, immersive fashion technology experience.

Communicate our product identity through strong typography, real fashion visuals, meaningful motion, and interactive 3D content.

### Discovery Experience

A curated environment for discovering projects, collections, professionals, and brand challenges.

Prioritize visual exploration rather than repetitive dashboard cards.

### Professional Workspace

A dense, functional, desktop-first creative environment.

Prioritize:

- Large 3D viewport
- Contextual tools
- Resizable panels
- Asset organization
- Properties inspector
- Version timeline
- Review and collaboration
- Keyboard shortcuts
- Clear interaction states

The 3D viewport must be the primary focus.

Do not waste valuable workspace area with unnecessary navigation or marketing content.

### Professional Profile

A fashion-oriented living portfolio combined with evidence of professional contributions.

It must showcase actual work while making skills and collaboration history understandable.

### Brand Experience

A professional environment for publishing briefs, reviewing collections, discovering talent, and managing creative projects.

All experiences should share one coherent brand identity without being visually identical.

## 11. Engineering Philosophy

You are not restricted to a specific programming language, framework, or architecture unless an existing project constraint requires it.

Inspect the current repository before making architectural decisions.

If the project is empty, evaluate suitable technologies for:

- Frontend
- Backend
- 3D rendering
- Asset processing
- Real-time collaboration
- Version control
- AI integration
- Authentication
- Database
- Object storage

Potential technologies include:

- TypeScript
- Next.js or React
- Three.js
- React Three Fiber
- Babylon.js
- WebGL and WebGPU
- Python
- FastAPI
- PostgreSQL
- Supabase
- WebSockets
- Yjs
- GLB and glTF
- S3-compatible object storage

These are options, not mandatory requirements.

Choose technologies based on product requirements, implementation speed, performance, maintainability, and long-term potential.

Research existing open-source solutions before implementing complex infrastructure from scratch.

Reuse appropriate, compatible open-source components and algorithms.

Preserve required licenses and attribution.

Do not reinvent mature technologies without a strong engineering reason.

## 12. Hackathon MVP Strategy

We are currently participating in the Fashion × IT × AI Hackathon.

The judges need to see a functional product, not just an ambitious concept.

Our MVP must demonstrate one convincing end-to-end workflow.

A suggested scenario:

1. A fashion brand publishes a creative brief.
2. AI transforms the brief into a structured project.
3. A fashion designer opens a garment inside the 3D workspace.
4. The designer modifies the garment's supported visual properties.
5. A new version is committed.
6. AI analyzes the design against the original brand brief.
7. An art director reviews and approves the design.
8. The contribution becomes part of the designer's professional portfolio.
9. The brand discovers the designer through demonstrated skills.

This is a suggested workflow. Improve it if you identify a stronger demonstration of our core value.

Do not sacrifice the quality of the core experience to implement dozens of incomplete features.

### MVP Priorities

P0 - Functional 3D workspace.

P0 - Project and design version management.

P0 - Meaningful AI integration.

P0 - Review and contribution attribution.

P0 - Professional portfolio generated from real project activity.

P1 - Brand challenges.

P1 - Real-time collaboration.

P1 - Talent discovery.

P2 - Advanced virtual runway.

P2 - Complex garment simulation.

P2 - Full marketplace and recruitment infrastructure.

Reevaluate these priorities based on implementation complexity and available time.

Do not misrepresent future capabilities as completed features.

## 13. Quality and Functional Requirements

Every visible primary interaction must work.

Do not create buttons that do nothing.

Do not fabricate AI responses, contribution histories, or professional achievements and present them as real.

Seeded demonstration data is acceptable when clearly distinguished from actual generated results.

Implement appropriate:

- Loading states
- Empty states
- Error states
- Validation
- Keyboard navigation
- Responsive behavior
- Authentication and authorization
- Asset upload validation
- Project permissions
- Version integrity
- Data persistence
- Error recovery

Consider the privacy and intellectual property of fashion assets.

Private collections must remain private.

Creative ownership and contribution attribution must be preserved.

Do not unnecessarily overengineer the hackathon MVP, but do not introduce avoidable architectural or security problems.

## 14. Autonomous Research and Decision-Making

I do not want you to follow this prompt mechanically.

Before implementation:

- Analyze the product from first principles.
- Inspect the existing codebase and available resources.
- Research comparable products and professional fashion workflows using accessible sources.
- Explore suitable open-source solutions.
- Evaluate multiple technical and design directions.
- Identify weaknesses in our initial concept.
- Discover valuable capabilities we may have overlooked.
- Decide what should be built now and what should be postponed.
- Establish a coherent product and design system.

You are allowed to make independent, reversible decisions.

Do not repeatedly ask for approval regarding routine implementation choices.

When multiple valid approaches exist, select the strongest one and briefly document your reasoning.

Ask for clarification only when a missing requirement, unavailable credential, destructive operation, or irreversible decision genuinely prevents progress.

If you find an approach that is significantly better than my initial proposal, use it and explain why.

Do not limit yourself to the examples in this document.

## 15. Implementation Workflow

Phase 1 - Understand the problem and inspect existing resources.

Phase 2 - Research and evaluate product, technology, and design alternatives.

Phase 3 - Establish architecture, information structure, and visual identity.

Phase 4 - Select and integrate professional fonts, icons, and visual assets.

Phase 5 - Implement the core end-to-end workflow.

Phase 6 - Integrate meaningful AI capabilities.

Phase 7 - Test functionality, persistence, performance, accessibility, and user experience.

Phase 8 - Critically review your own implementation as a senior product designer and principal engineer.

Phase 9 - Fix weaknesses and refine the final experience.

Do not stop after generating a plan, documentation, or a visual prototype.

Proceed with implementation.

Maintain a concise decision log, but prioritize building the actual product over writing excessive documentation.

## 16. Final Quality Standard

Before considering the work complete, ask yourself:

- Does this look like a real international fashion technology startup?
- Does the workspace feel like professional creative software?
- Is the 3D experience genuinely interactive?
- Does AI solve a real fashion industry problem?
- Can a user demonstrate professional experience through the platform?
- Can a brand understand the value immediately?
- Are our fonts, icons, and visual assets intentionally selected?
- Have we avoided generic AI-generated design?
- Is our primary workflow functional from beginning to end?
- Would professional fashion designers actually want to use this product?
- Can we convincingly demonstrate our differentiation to hackathon judges?

If the answer to any important question is no, improve the implementation.

Our objective is not to produce another hackathon prototype that looks like every other AI-generated application.

Our objective is to establish the foundation of a globally competitive fashion technology platform.

Think independently. Challenge conventional solutions. Research deeply. Design intentionally. Engineer professionally.

**Build ATELIER 3D.**

---

# 17. Mandatory Design Research, References & Modern UI Technology

Before designing or implementing ATELIER 3D, conduct an actual visual and technical research process.

Do not rely exclusively on your training knowledge, familiar UI libraries, or default design patterns.

Research currently available components, interaction patterns, shaders, creative development techniques, and recent design trends.

## Primary Component References

Inspect the following resources directly:

- https://21st.dev/
- https://reactbits.dev/
- https://pro.reactbits.dev/changelog
- https://shaders.paper.design/
- https://motion-primitives.com/
- https://animate-ui.com/
- https://ui.aceternity.com/
- https://magicui.design/
- https://motion.dev/
- https://gsap.com/
- https://rive.app/
- https://spline.design/

Explore their current component catalogs, recent releases, live examples, source code, documentation, and available integration methods.

Where available, use official CLI tools, MCP integrations, registries, GitHub repositories, and agent skills.

Do not merely imitate screenshots when usable implementation source code is available.

## Animation Components to Investigate

Research these components as potential building blocks:

React Bits:

- Dither Veil
- Swarm Cursor
- Metallic Paint
- Scroll Expand
- Halftone Reveal
- Pixel Transition
- Laser Flow
- Specular Button
- Circular Gallery
- Dome Gallery
- Flying Posters
- Model Viewer
- Gradual Blur
- Staggered Menu
- Image Trail
- Elastic Mesh

Paper Shaders:

- Image Dithering
- Fluted Glass
- Liquid Metal
- Halftone CMYK
- Paper Texture
- Grain Gradient
- God Rays
- Lens Distortion

Motion Primitives:

- Morphing Dialog
- Morphing Popover
- Dynamic Toolbar
- Expandable Toolbar
- Image Comparison
- Transition Panel
- Animated Background
- Text Morph
- Progressive Blur

Animate UI:

- Animated Icons
- Animated Tabs
- Animated Tooltips
- Page Transitions
- Spring-based Interaction
- Avatar Group

These are exploration candidates, not a mandatory list of effects to install.

Discover additional components released recently that may be more suitable.

Evaluate every animation in the context of our product, performance budget, and professional workflow.

Do not turn ATELIER 3D into a component showcase.

## AI-Native Interface References

Research:

- https://ui.shadcn.com/docs/ai-elements
- https://ui.shadcn.com/docs/changelog/2026-10-ai-elements
- https://elements.ai-sdk.dev/
- https://www.assistant-ui.com/
- https://www.assistant-ui.com/docs/tools/tool-ui

Investigate modern AI-native interaction patterns:

- Context-aware prompt composers
- Multimodal attachment interfaces
- Agent execution timelines
- Streaming UI
- Structured plans
- Interactive artifacts
- Tool execution states
- Generative UI
- Inline AI suggestions
- Visual alternatives
- Human approval interactions
- Contextual editing tools

Our AI Creative Director must not be a generic chatbot.

When a user asks AI to suggest alternative materials, colors, accessories, or garment configurations, render interactive, actionable interface elements directly.

Whenever possible, let the user preview AI suggestions inside the actual 3D scene before accepting them.

Approved AI-generated changes must create attributable project versions and remain reversible.

AI execution states must represent real system activity rather than decorative fake progress.

## Fashion Industry Creative References

Study the visual language, interaction design, motion, composition, and art direction of:

- https://www.monogrid.com/en/project/prada-palazzo-prada-galleria-website/
- https://www.monogrid.com/en/project/miu-miu-manifeste-wardrobe/
- https://monogrid.com/en/project/la-famiglia-mystery-unfolds/
- https://monogrid.com/en/project/vogue-voguerama/
- https://www.monogrid.com/en/project/istituto-marangoni-i-am-ai

Additionally explore:

- https://www.awwwards.com/
- https://godly.website/
- https://land-book.com/
- https://mobbin.com/
- https://layers.to/
- https://savee.it/

Do not copy these products.

Extract their underlying creative principles and translate them into an original fashion technology experience.

## Typography and Asset Discovery

Before choosing any font or icon, inspect the existing project assets and accessible local design resources.

Research:

- https://www.figma.com/community
- https://www.fontshare.com/
- https://fonts.google.com/
- https://fontesk.com/
- https://iconify.design/
- https://phosphoricons.com/
- https://iconoir.com/
- https://lottiefiles.com/

Use professionally designed, legally available fonts, SVG icons, textures, illustrations, and 3D assets.

Do not select default fonts and icon libraries out of convenience.

If Figma access or local design resources are available, inspect them.

If they are unavailable, use verified open-source or appropriately licensed alternatives.

Select and integrate actual font assets, not imaginary CSS font-family references.

## Signature Experience

Develop an original signature interaction for ATELIER 3D.

Explore the possibility of a cinematic transition from an editorial fashion experience into a real interactive 3D atelier.

For example:

A fashion garment begins as an editorial visual, gradually reveals its material and geometry, and transitions into a fully interactive 3D workspace.

The user moves from observing fashion to actively creating it.

This is a creative direction, not a prescribed implementation.

You are encouraged to invent a stronger signature experience.

## Professional Workspace Motion

The workspace requires a fundamentally different animation philosophy from the landing page.

Use restrained, responsive, meaningful motion for:

- Object selection
- Material application
- Version switching
- Before/after comparisons
- Contextual toolbars
- Panel resizing
- Asset previews
- Spatial annotations
- Collaboration presence
- AI-generated design previews
- Review approvals

Do not use expensive decorative shaders or continuous animations inside the workspace unless they serve a real purpose.

Keep the 3D viewport responsive while AI tasks and interface animations are running.

## Research Deliverable

Maintain a concise reference map containing:

- Reference URL
- Component or interaction name
- Intended product location
- Reason for selection
- Source code availability
- License
- Performance considerations
- Required modifications

Do not pretend to have inspected inaccessible resources.

Do not purchase commercial assets without authorization.

Prioritize reusable, appropriately licensed source code.

Use references as foundations for innovation, not as limits on creativity.

The final design must not look like React Bits, shadcn, 21st.dev, or any other component library.

It must look like ATELIER 3D.

Research independently, select intelligently, customize deeply, implement functionally, and refine the result through visual and technical evaluation.
