# Mark Qiu (邱天承)

> Mark Qiu is a product engineer who takes products from a first idea to people using them: Make Me a Movie, Shunlu, CocktailSteps and Ten Thousand Suns.

I'm Mark, a product engineer. I take products from a first idea to people using them.

- [The full site, in English and Chinese](https://markqiu.me/)
- [This text in Chinese](https://markqiu.me/zh/index.md)
- [Email](mailto:mark24680617@gmail.com)
- [LinkedIn](https://www.linkedin.com/in/mark-q-4a1901237/)
- [GitHub](https://github.com/mark24680617)

## Products

### Make Me a Movie

Live. A chat agent that turns a written brief into a finished short film.

A chat-based AI agent for video and music. Making a film should feel like talking to ChatGPT or Claude, so it works right inside them: connect it once, ask in the chat, and a written brief comes back as a finished short film — script, voices, music, final cut — quoted first and never charged past what you approved. On the site, a chat agent for making a music video from your own song is in private testing. Behind it is an agent orchestration system that takes a film from script and cast to the final cut, and an LLM gateway with fallback routing: when one model fails to write the script, another provider’s takes over. Every shot keeps a receipt anyone can check, without signing in. Formerly VeriStudio.

- Hackathon Winner
- Built with: Python, FastAPI, Next.js, MCP, Backblaze B2
- Links: [Live App](https://makemeamovie.app/), [Devpost](https://devpost.com/software/veristudio)

### Shunlu 顺路

On the App Store since November 2026, in Chinese and English.

A free carpool board for people already going the same way — the name means “on the way.” Drivers post trips they are making anyway, across California and into neighboring states; riders post where they need to go, or team up to split an Uber. Contact details are exchanged only once both sides agree, and only approximate locations are stored. On the App Store in Chinese and English.

- Built with: Expo, Cloudflare Workers, Supabase
- Tags: iOS App
- Links: [shunlu.app](https://shunlu.app/)

### CocktailSteps

Live. Built for OpenAI Build Week.

Photograph your bar shelf and get cocktails you can actually make, each with a short video demonstration per pour. Vision-model suggestions must be confirmed before anything is recommended, while ranking, quantities and serving math stay in deterministic TypeScript so the model can never invent a recipe. Built for OpenAI Build Week and now live.

- Built with: Next.js, OpenAI, Supabase, Vercel
- Links: [cocktailsteps.com](https://cocktailsteps.com/), [Devpost](https://devpost.com/software/cocktailsteps)

### Ten Thousand Suns

Open to visit. Presented at the United Nations.

An immersive 3D virtual gallery pairing 2,000-year-old Han dynasty rubbings with contemporary responses from young autistic artists. Walk 22 works via guided tours or free-roam — presented at the United Nations.

- Built with: WebGL
- Tags: Exhibition, 3D Gallery, Interactive
- Links: [Enter Exhibition](https://luqlabs.com/ten_thousand_suns/)

## Where I've worked

### LUQ LABS

2026 to now

Founder. I take products end to end: architecture, development and App Store release.

- Delivered Lu Xun & Han Pictorial Art for the Lu Xun Cultural Foundation — a bilingual WebGL exhibition whose seven halls reconstruct the Han pictorial-stone catalogue Lu Xun outlined for twenty-three years and never printed
- Built and launched CitizenReady AI — AI-powered citizenship test prep with mock interviews, SM-2 spaced repetition, and support for 9 languages
- Developed Rental Note, a mobile app for landlords and tenants to track payments, leases, and maintenance
- Shipped Shunlu to the App Store — a free, bilingual carpool board for trips across California, with an Expo app on a Cloudflare Workers and Supabase backend
- Handled end-to-end product lifecycle: architecture, development, App Store deployment, and in-app purchase integration via StoreKit and S2S
- Tags: Mobile App, AI Agents, Expo, StoreKit, S2S, Three.js, WebGL
- Links: [luqlabs.com](https://luqlabs.com)

### Phoenix TV US

2026 to now, part-time

IT Specialist, covering IT, the master control room and business-side work.

- Handle IT for the U.S. operation
- Cover the master control room (MCR), where the channel’s on-air output is monitored
- Take on business-side work alongside both

### Bilibili

June to August 2024

Backend Developer Intern in Shanghai. Cut slow-running queries by 80% with caching and built a data visualization platform for the Operations Team.

- Built an internal data visualization platform for the Operations Team, displaying data from MySQL using Hive
- Achieved 80% reduction in slow-running queries by implementing Taishan caching
- Integrated local dev environment with GitLab, TAPD, and Goland using the Kratos framework
- Deployed backend services to UAT and pre-environments, ensuring data consistency
- Tags: Go, MySQL, Redis, Hive, Kratos

### SOCCCD

April 2022 to June 2023

Project Specialist on the student design team of the South Orange County Community College District, redesigning its student portal.

- Collaborated on the redesign of Mysite, the district's student portal
- Conducted user research and feedback sessions to identify pain points in student workflows
- Contributed to MAP Lite 3.0 update with wireframing and prototyping

## Also shipped

### CitizenReady AI

On the App Store

AI-powered citizenship test preparation with mock interviews, SM-2 spaced repetition, support for 9 languages, and a full bank of 128 official questions.

- Tags: AI/ML, 9 Languages, SM-2

### Rental Note

On the App Store

Simple and reliable rental tracking for landlords and tenants — payments, leases, and maintenance all in one place.

- Tags: Mobile, Finance, Tracking

### Find a Job

Hackathon build

An open-source job-application agent that writes each answer out of facts read from your resume, where TypeScript — not the model — rejects any draft that cites a fact the profile doesn’t hold or underlines a phrase missing from its own answer: one correction round, then a refusal naming what broke. Uncited prose renders plain and vouches for nothing. Built for the All Things Agentic hackathon. Since then the live app has gained Jo, a chat agent that drafts and revises with you under the same citation check; nothing changes until you accept it.

- Tags: Next.js, TypeScript, Claude, Gemini, Cloud Run
- Links: [Live App](https://find-a-job-572064776552.us-west1.run.app/), [GitHub](https://github.com/mark24680617/find_a_job)

### LineCanary

Hackathon build

Synthetic uptime monitoring for business phone lines and the voice agents answering them: a scheduled test call walks the caller journey, and its structured result is asserted against operator-written expectations, then diffed against that check’s own history so a quietly changed IVR menu surfaces as a named regression. A check gone quiet for 26 hours reads stale, never green. Built for the CALL-E hackathon and merged into CALL-E’s own skill registry.

- Tags: TypeScript, Node.js, CALL-E
- Links: [Sample Status Page](https://linecanary-production.up.railway.app/status/dental-ivr), [CALL-E Registry](https://github.com/CALLE-AI/awesome-phone-call-agents/tree/main/apps/typescript/linecanary), [GitHub](https://github.com/mark24680617/linecanary)

### Lu Xun & Han Pictorial Art

Client Work

A bilingual WebGL exhibition for the Lu Xun Cultural Foundation. Seven halls follow the catalogue of Han pictorial stones Lu Xun outlined over twenty-three years and never printed — the parts he left unfilled stand as carved steles bearing only their titles. 19 catalogue works on a single scroll-driven camera path, with an AI-narrated tour and runtime zh/en subtitles.

- Tags: Three.js, WebGL, Bilingual
- Links: [Enter Exhibition](https://luqlabs.com/luxun_hanhua/)

### LicenseLink

Project

Licensing platform for musical theatre with an AI copilot that streamlines rights management and contract workflows.

- Tags: TypeScript, Docker, AI Copilot

### WFC — WorkFlow_Customize

On GitHub

Local-first CLI and desktop tool for managing Claude Code configuration — scan project setups, save and apply presets, and get AI-powered diagnostics, all kept on your machine.

- Tags: TypeScript, Bun, Tauri
- Links: [View Repo](https://github.com/mark24680617/wfc)

### Cue

In private testing

A chat agent that makes a music video from your own song. For now, a test card.

## School

### University of California, Irvine

2025

Bachelor's degree in Informatics.

B.S. Informatics · GPA: 3.7

### Harvard Business School Foundry

Founder Program

From an early-stage idea toward launch.

Harvard Business School’s AI-native program for founders, taking a venture from an early-stage idea toward launch.

### Whittier Christian High School

2020

Academic Decathlon medal and Student Council.

Bronze Medal in Economics at the Orange County Academic Decathlon. Elected to Student Council after delivering a campaign speech to the entire school.

## Outside

I photograph landscapes when I travel. 20+ Destinations. Off air, I play acoustic guitar.

- [Photo gallery](https://markqiu.me/gallery.html)
