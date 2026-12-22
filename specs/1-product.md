# 1. Product spec

What the site does and how we know it works. How it is built is in [2-architecture.md](2-architecture.md).

## Goal

theforwardaiengineer.tech shows what Manoj Madushanka can do, and gives him one place to publish recommendations, writing and videos. A visitor should know who he is, what he has built and where he is heading within 30 seconds.

| Visitor | Comes for | Must find quickly |
| --- | --- | --- |
| Recruiter or hiring manager | Proof of ability | Career line, results with numbers, CV, email |
| Developer | A tool, a tutorial or a video | Store category, blog post, copyable install command |
| Client or collaborator | Trust | Case studies, live projects |
| Manoj (the only admin) | Publishing | Add a store item in under two minutes |

## Pages

| Tab | Route | Content comes from |
| --- | --- | --- |
| Home | `/` | Everything below |
| Work | `/work`, `/work/:slug` | Admin, first filled from [content/projects.json](content/projects.json) |
| Store | `/store`, `/store/:category`, `/store/:category/:slug` | Admin |
| Blog | `/blog`, `/blog/:slug` | Admin |
| Videos | `/videos` | Admin, by pasting YouTube links |
| About | `/about` | [content/profile.json](content/profile.json), in the code |
| (no tab) | `/admin` | Sign-in for Manoj |

## Requirements

Each line is testable. Tasks and tests refer to these ids.

### Every page

- **G1** The navigation shows a tab only when that section has something published. About always shows. An empty section is never visible.
- **G2** The first HTML response already contains the page's title, description, canonical link and Open Graph tags, so previews work in LinkedIn, WhatsApp and Slack, which don't run JavaScript.
- **G3** An unknown address returns HTTP 404 and a page that links to Home and Store.
- **G4** Pages work from 360 px wide with no sideways scrolling, by keyboard alone, and at WCAG 2.2 AA contrast.
- **G5** Light and dark themes follow the visitor's system. The header button overrides that and is remembered.
- **G6** On a mid-range phone, Lighthouse reports LCP of 2.5 s or less and a performance score of 90 or more. Public JavaScript stays under 150 KB gzipped, not counting the admin code.
- **G7** Loading, empty and error states each have their own text. An error says what to do next.

### Home

- **H1** Shows the headline and intro from `profile.json`, a link to Work and a CV download.
- **H2** Draws the career as one forward arrow, with a stop for each employer and "Next: AI engineering" at the head.
- **H3** Shows up to four featured projects, three featured store items, two latest posts and two latest videos. A block with no content does not appear.

### Work

- **W1** Lists published projects: work first, then personal, each in admin order.
- **W2** Each project has a page with the problem, what Manoj did, the result, the technologies and any public links.

### Store

The store is a set of recommendations with links out. There is no cart or payment.

- **S1** `/store` groups published items by category, in admin order. Empty categories are hidden.
- **S2** `/store/:category` shows one category. The filter buttons are links, so every view can be shared.
- **S3** An item page shows the summary, "Why I recommend it" ("Why I built it" for his own), photo, install snippet, price label and link. Parts that are empty are left out.
- **S4** Items Manoj made carry a "Built by me" label.
- **S5** An install snippet has a Copy button that copies the exact text and then reads "Copied".
- **S6** Affiliate links show the word "affiliate" beside them and use `rel="sponsored noopener"`. While any is published, every store page says that these links may earn a commission. If one goes to Amazon, those pages also show this exact sentence: "As an Amazon Associate I earn from qualifying purchases."
- **S7** For Amazon links the price label must be empty, and the link goes straight to Amazon, never through a redirect on this site. Amazon's product photos are not uploaded; Manoj uses his own.

### Blog

- **B1** `/blog` lists published posts, newest first, with title, summary, date, reading time and tags.
- **B2** A post is either written here in Markdown or links to an article elsewhere (Medium, LinkedIn). A linked post opens that site and shows its name.
- **B3** `/blog/:slug` has highlighted code blocks with Copy buttons and a comfortable reading width.
- **B4** `/rss.xml` contains the 20 latest published posts.

### Videos

- **V1** `/videos` lists published videos, newest first, with thumbnail, title and note.
- **V2** The YouTube player loads only after the visitor presses play, and it plays on the page.

### About

- **A1** Shows summary, experience, education, certifications, skills and contact links from `profile.json`.
- **A2** "Download CV" serves a public copy of the CV **without the phone number**. Until Manoj adds that file and sets `cv` in `profile.json`, no CV button appears.

### Admin

- **D1** `/admin` asks for a password. No public page links to it, and search engines are told not to index it.
- **D2** After sign-in there are five lists: store items, categories, projects, posts and videos. Each can add, edit, publish, unpublish and delete. Delete asks for confirmation.
- **D3** A store item needs only a name, summary, category and link. The slug fills in from the name and can be edited.
- **D4** A mistake is shown beside its field in plain words, and nothing typed is lost. Leaving with unsaved changes asks first.
- **D5** Images up to 5 MB can be uploaded with a required description. The form shows a preview. In a Markdown field, "Insert image" uploads one and places it at the cursor.
- **D6** Pasting a YouTube link fills in the title and thumbnail.
- **D7** The post editor can preview the Markdown exactly as it will be published.
- **D8** A category that still has items cannot be deleted. The message says how many items to move first.

### MCP server (phase 5)

The feature that makes the site's name true: visitors can question the site from their own AI assistant.

- **M1** `/mcp` offers read-only tools for the profile, projects, store and posts.
- **M2** It returns published content only.
- **M3** It needs no AI key and costs nothing per question, because the visitor's assistant does the thinking.
- **M4** Home shows the connect command, and the store lists it as "Built by me".

## Content rules

1. **Only true statements.** Every claim about Manoj must come from his CV, his public repositories or Manoj himself. Never invent results, numbers, testimonials or recommendations.
2. **Honest about AI.** He is a senior full-stack engineer moving into AI, with an MSc in progress. Don't call him an AI expert until the published work shows it.
3. **Employers' information stays private.** Work case studies use only what the CV already says. No screenshots, code, client data or internal names.
4. **No phone number** in the repository, the site or the public CV.
5. Course projects and forks are not shown as his own work.

## Not in version 1

Payments, comments, newsletter, contact form, search, visitor accounts, analytics, translations, automatic YouTube import and an on-site chatbot. Add one only by writing its requirements here first.

## Assumptions to confirm

These choices were made for Manoj so work can start. Changing one means editing the requirement next to it.

| Assumed | Affects |
| --- | --- |
| The store recommends and links out; it does not sell | S1 to S7 |
| Posts may be written here or linked from elsewhere | B2 |
| The headline is "Senior full-stack engineer, moving forward into AI." | H1 |
| The site is in English | All |
| The employer is spelled "Cloud Solutions International", as on the company's older website and in press coverage. The CV says "Cloud Solution International" | `profile.json`, `projects.json` |
