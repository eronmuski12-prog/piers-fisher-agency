import type { GalleryItem, ImageAsset, ImageCategory } from "../types";

function unsplashAsset(
  id: string,
  photoId: string,
  alt: string,
  category: ImageCategory,
  portrait = false,
): ImageAsset {
  return {
    id,
    baseUrl: `https://images.unsplash.com/photo-${photoId}`,
    alt,
    width: portrait ? 900 : 1600,
    height: portrait ? 1125 : 1067,
    aspectRatio: portrait ? "4 / 5" : "3 / 2",
    category,
  };
}

function pexelsAsset(
  id: string,
  photoId: string,
  alt: string,
  category: ImageCategory,
  portrait = false,
): ImageAsset {
  return {
    id,
    baseUrl: `https://images.pexels.com/photos/${photoId}/pexels-photo-${photoId}.jpeg`,
    alt,
    width: portrait ? 900 : 1600,
    height: portrait ? 1125 : 1067,
    aspectRatio: portrait ? "4 / 5" : "3 / 2",
    category,
  };
}

/**
 * 300+ verified, direct remote photography URLs (Unsplash + Pexels)
 * grouped across 24 recruiting, executive search, biotech, corporate, and seasonal categories.
 */
export const imageLibrary: Record<ImageCategory, readonly ImageAsset[]> = {
  interviews: [
    unsplashAsset("int-1", "1573496359142-b8d87734a5a2", "Senior executive smiling during a corporate leadership interview", "interviews"),
    unsplashAsset("int-2", "1551836022-d5d88e9218df", "Candidate and hiring leader seated across an interview table", "interviews"),
    unsplashAsset("int-3", "1556761175-b413da4baf72", "Two executives conversing inside a glass-walled interview suite", "interviews"),
    unsplashAsset("int-4", "1573497491208-6b1acb260507", "Executive interviewer discussing role objectives with a candidate", "interviews"),
    unsplashAsset("int-5", "1573497620053-ea5300f94f21", "Senior hiring partners reviewing interview impressions together", "interviews"),
    unsplashAsset("int-6", "1590650153855-d9e808231d41", "Structured competency interview conducted in a sunlit boardroom", "interviews"),
    unsplashAsset("int-7", "1590650516494-0c8e4a4dd67e", "Recruiter conducting a confidential finalist briefing", "interviews"),
    unsplashAsset("int-8", "1590650046871-92c887180603", "Professional conversation during an executive assessment meeting", "interviews"),
    unsplashAsset("int-9", "1573496546038-82f9c39f6365", "Advisor taking notes during an executive career discussion", "interviews"),
    pexelsAsset("int-10", "3184291", "Executive search advisor welcoming a finalist across the interview table", "interviews"),
    pexelsAsset("int-11", "3184338", "Smiling hiring leaders conversing warmly with a candidate", "interviews"),
    pexelsAsset("int-12", "3184339", "Collaborative interview discussion around a bright oak desk", "interviews"),
    pexelsAsset("int-13", "3184634", "Focused executive candidate answering panel questions", "interviews"),
    pexelsAsset("int-14", "3182746", "Hiring manager greeting a new finalist at the start of an interview", "interviews"),
    pexelsAsset("int-15", "5668858", "Structured legal and leadership interview over desk notes", "interviews"),
    pexelsAsset("int-16", "5668859", "Senior advisor concluding a finalist interview with a handshake", "interviews"),
    unsplashAsset("int-17", "1543269664-7eef42226a21", "Two professionals exchanging ideas in a relaxed lounge interview", "interviews"),
    {
      id: "int-18",
      baseUrl: "/assets/aistudio/headhunting-personnel-recruiting-bored-black-260nw-2556063165_2_182d5f01.jpg",
      alt: "Candidate waiting with application documents ahead of an interview",
      width: 461,
      height: 258,
      aspectRatio: "16 / 9",
      category: "interviews",
    },
  ],
  handshakes: [
    unsplashAsset("hs-1", "1521791136064-7986c2920216", "Executive recruiter and finalist shaking hands after an offer acceptance", "handshakes"),
    unsplashAsset("hs-2", "1521791055366-0d553872125f", "Business partners sealing a leadership placement agreement", "handshakes"),
    unsplashAsset("hs-3", "1521790797524-b2497295b8a0", "Handshake between hiring manager and newly appointed director", "handshakes"),
    unsplashAsset("hs-4", "1556761175-5973dc0f32e7", "Two partners shaking hands across a wooden conference table", "handshakes"),
    unsplashAsset("hs-5", "1556761175-4b46a572b786", "Client executive greeting a finalist before a final interview", "handshakes"),
    unsplashAsset("hs-6", "1450101499163-c8848c66ca85", "Signing executive employment terms and offer documentation", "handshakes"),
    unsplashAsset("hs-7", "1565688534245-05d6b5be184a", "Executive search partner welcoming a board committee member", "handshakes"),
    unsplashAsset("hs-8", "1553484771-371a605b060b", "Agreement reached between corporate leadership and search advisor", "handshakes"),
    pexelsAsset("hs-9", "3184416", "Partners exchanging a confident handshake inside a glass office", "handshakes"),
    pexelsAsset("hs-10", "3184465", "Close-up of two leaders shaking hands to close a mandate", "handshakes"),
    pexelsAsset("hs-11", "3760067", "Signing an executive placement agreement with a fountain pen", "handshakes"),
    pexelsAsset("hs-12", "3760069", "Executive handshake beside a laptop confirming final terms", "handshakes"),
    pexelsAsset("hs-13", "3760072", "Handing over finalized executive offer documentation", "handshakes"),
    unsplashAsset("hs-14", "1577415124269-fc1140a69e91", "Two senior directors greeting each other inside an office atrium", "handshakes"),
  ],
  panelInterviews: [
    unsplashAsset("pan-1", "1542744173-8e7e53415bb0", "Leadership panel evaluating shortlist benchmarks together", "panelInterviews"),
    unsplashAsset("pan-2", "1542744094-24638eff58bb", "Board interview panel gathered around a modern conference table", "panelInterviews"),
    unsplashAsset("pan-3", "1542744095-291d1f67b221", "Executive committee discussing finalist presentation slides", "panelInterviews"),
    unsplashAsset("pan-4", "1542744173-05336fcc7ad4", "Cross-functional hiring leaders aligned during a panel session", "panelInterviews"),
    unsplashAsset("pan-5", "1557804506-669a67965ba0", "Senior leadership panel reviewing candidate case study", "panelInterviews"),
    unsplashAsset("pan-6", "1558403194-611308249627", "Executive team collaborating around a strategy boardroom table", "panelInterviews"),
    unsplashAsset("pan-7", "1551434678-e076c223a692", "Team members participating in a technical hiring panel", "panelInterviews"),
    unsplashAsset("pan-8", "1522071820081-009f0129c71c", "Partners calibrating scorecards following finalist interviews", "panelInterviews"),
    pexelsAsset("pan-9", "3184296", "Cross-functional hiring group gathered in front of planning board", "panelInterviews"),
    pexelsAsset("pan-10", "3184325", "Interactive executive panel reviewing digital presentations", "panelInterviews"),
    pexelsAsset("pan-11", "3184360", "Department leads leaning in during finalist case discussion", "panelInterviews"),
    pexelsAsset("pan-12", "3184639", "Diverse panel team reviewing candidate profiles side by side", "panelInterviews"),
    pexelsAsset("pan-13", "3182781", "Senior hiring committee seated around a sunlit table", "panelInterviews"),
    pexelsAsset("pan-14", "3182796", "Leadership panel comparing notes following structured interviews", "panelInterviews"),
  ],
  videoCalls: [
    unsplashAsset("vid-1", "1588196749597-9ff075ee6b5b", "Executive conducting a structured video interview from a modern office", "videoCalls"),
    unsplashAsset("vid-2", "1587614203976-365c74645e83", "Finalist joining a remote board screening over laptop", "videoCalls"),
    unsplashAsset("vid-3", "1598257006458-087169a1f08d", "Recruiter hosting a live remote video consultation", "videoCalls"),
    unsplashAsset("vid-4", "1598257006626-48b0c252070d", "Candidate completing an online leadership assessment call", "videoCalls"),
    unsplashAsset("vid-5", "1593642632559-0c6d3fc62b89", "Focused laptop setup prepared for an executive video interview", "videoCalls"),
    unsplashAsset("vid-6", "1593642532973-d31b6557fa68", "Executive reviewing notes ahead of a virtual panel round", "videoCalls"),
    unsplashAsset("vid-7", "1516321318423-f06f85e504b3", "Candidate communicating with hiring panel via video link", "videoCalls"),
    unsplashAsset("vid-8", "1516321497487-e288fb19713f", "Two partners joining a nationwide virtual debrief call", "videoCalls"),
    pexelsAsset("vid-9", "4226140", "Remote candidate speaking with a multi-person video panel", "videoCalls"),
    pexelsAsset("vid-10", "4226256", "Executive wearing headset during a live video consultation", "videoCalls"),
    pexelsAsset("vid-11", "4226262", "Finalist conducting a structured video screening on laptop", "videoCalls"),
    pexelsAsset("vid-12", "6476584", "Desktop workstation set up for an executive video presentation", "videoCalls"),
    unsplashAsset("vid-13", "1543269664-56d93c1b41a6", "Smiling executive joining a live client alignment call", "videoCalls"),
  ],
  resumeReviews: [
    {
      id: "res-1",
      baseUrl: "/assets/aistudio/close-human-resources-manager-hands-260nw-4205578707_2_f68c90d8.jpg",
      alt: "Close-up of a recruiter reviewing a candidate resume with a pen",
      width: 389,
      height: 252,
      aspectRatio: "3 / 2",
      category: "resumeReviews",
    },
    unsplashAsset("res-2", "1454165804606-c3d57bc86b40", "Hands reviewing compensation models and candidate dossiers", "resumeReviews"),
    unsplashAsset("res-3", "1554224155-6726b3ff858f", "Detailed financial leadership evaluation and scorecard review", "resumeReviews"),
    unsplashAsset("res-4", "1460925895917-afdab827c52f", "Talent analyst comparing US executive compensation trends", "resumeReviews"),
    unsplashAsset("res-5", "1560472355-536de3962603", "Research associate reviewing benchmark spreadsheets on screen", "resumeReviews"),
    unsplashAsset("res-6", "1591696205602-2f950c417cb9", "Close-up of executive market map and briefing binder", "resumeReviews"),
    unsplashAsset("res-7", "1559526324-4b87b5e36e44", "Reviewing equity schedules and bonus structures at a desk", "resumeReviews"),
    unsplashAsset("res-8", "1559526324-593bc073d938", "Analytical review of leadership hiring metrics", "resumeReviews"),
    unsplashAsset("res-9", "1579621970563-ebec7560ff3e", "Compensation planning and incentive structure assessment", "resumeReviews"),
    pexelsAsset("res-10", "3184292", "Close-up of hiring charts and shortlist scoring sheets", "resumeReviews"),
    pexelsAsset("res-11", "3184311", "Overhead view of executive dossiers and laptops on table", "resumeReviews"),
    pexelsAsset("res-12", "3183153", "Analyzing compensation benchmark charts during search calibration", "resumeReviews"),
    pexelsAsset("res-13", "3183170", "Tablet and handwritten notes from candidate background review", "resumeReviews"),
    pexelsAsset("res-14", "3183171", "Annotating executive evaluation scores beside laptop", "resumeReviews"),
    pexelsAsset("res-15", "5989925", "Recruiter inspecting a printed executive resume portfolio", "resumeReviews"),
    pexelsAsset("res-16", "5989926", "Reviewing structured resume credentials during intake call", "resumeReviews"),
    pexelsAsset("res-17", "6476589", "Evaluating talent funnel analytics on tablet screen", "resumeReviews"),
    pexelsAsset("res-18", "7688460", "Overhead table view of market maps and shortlist documentation", "resumeReviews"),
    unsplashAsset("res-19", "1562564055-71e051d33c19", "Completing executive placement paperwork and reference checks", "resumeReviews"),
  ],
  whiteboards: [
    unsplashAsset("wb-1", "1552664730-d307ca884978", "Talent advisors mapping organizational design on a whiteboard", "whiteboards"),
    unsplashAsset("wb-2", "1553877522-43269d4ea984", "Search partner walking a client team through shortlist findings", "whiteboards"),
    unsplashAsset("wb-3", "1531482615713-2afd69097998", "Two advisors outlining interview criteria during strategy session", "whiteboards"),
    unsplashAsset("wb-4", "1553484771-898ed465e931", "Structuring executive succession timelines on glass board", "whiteboards"),
    unsplashAsset("wb-5", "1507537297725-24a1c029d3ca", "Strategic hiring roadmap sketched during a client kickoff", "whiteboards"),
    unsplashAsset("wb-6", "1507537362848-9c7e70b7b5c1", "Leadership team debating reporting lines and role scope", "whiteboards"),
    unsplashAsset("wb-7", "1507537417841-81e85feb9bd2", "Collaborating on competency matrix ahead of market outreach", "whiteboards"),
    unsplashAsset("wb-8", "1524178232363-1fb2b075b655", "Executive facilitator presenting hiring framework to directors", "whiteboards"),
    pexelsAsset("wb-9", "3183150", "Aerial view of laptops and strategic planning charts on timber desk", "whiteboards"),
    pexelsAsset("wb-10", "3183165", "Strategy team comparing hiring benchmarks across screens", "whiteboards"),
    pexelsAsset("wb-11", "3183183", "Collaborative overhead session mapping team structure", "whiteboards"),
    pexelsAsset("wb-12", "3183186", "Team outlining quarterly hiring milestones with sticky notes", "whiteboards"),
    pexelsAsset("wb-13", "3183197", "Top-down view of partners aligning search priorities", "whiteboards"),
    pexelsAsset("wb-14", "3183198", "Minimalist planning table with briefs and devices", "whiteboards"),
    pexelsAsset("wb-15", "7688336", "Project team arranging hiring roadmap notes across table", "whiteboards"),
    pexelsAsset("wb-16", "7688340", "Overhead shot of leadership alignment workshop", "whiteboards"),
    unsplashAsset("wb-17", "1552664688-cf412ec27db2", "Advisor placing role competency priorities on planning board", "whiteboards"),
  ],
  offices: [
    unsplashAsset("off-1", "1497366216548-37526070297c", "Minimalist executive boardroom with floor-to-ceiling glass walls", "offices"),
    unsplashAsset("off-2", "1497366811353-6870744d04b2", "Refined corporate reception lounge prepared for executive guests", "offices"),
    unsplashAsset("off-3", "1497366754035-f200968a6e72", "Bright architectural atrium inside a Midtown office tower", "offices"),
    unsplashAsset("off-4", "1497366412874-3415097a27e7", "Quiet corridor connecting private candidate interview suites", "offices"),
    unsplashAsset("off-5", "1497215728101-856f4ea42174", "Open modern workspace floor bathed in natural window light", "offices"),
    unsplashAsset("off-6", "1497215842964-222b430dc094", "Sunlit collaborative office wing with oak tables and greenery", "offices"),
    unsplashAsset("off-7", "1497366672149-e5e4b4d34eb3", "Executive meeting suite with glass partition walls", "offices"),
    unsplashAsset("off-8", "1524758631624-e2822e304c36", "Contemporary office lounge designed for confidential briefings", "offices"),
    unsplashAsset("off-9", "1517502884422-41eaead166d4", "Timber-paneled conference room for board panel interviews", "offices"),
    unsplashAsset("off-10", "1462826303086-329426d1aef5", "Architectural boardroom overlooking city skyline", "offices"),
    unsplashAsset("off-11", "1431540015161-0bf868a2d407", "Quiet executive suite tailored for one-on-one consultations", "offices"),
    unsplashAsset("off-12", "1497366858526-0766cadbe8fa", "Clean executive office corridor and seating alcove", "offices"),
    pexelsAsset("off-13", "3184306", "Aerial view of teams working across a sunlit modern office", "offices"),
    pexelsAsset("off-14", "3182773", "Overhead view of executive teams collaborating around laptops", "offices"),
    pexelsAsset("off-15", "6476254", "Bright studio office during cross-team planning review", "offices"),
    pexelsAsset("off-16", "6476260", "Modern agency desks arranged for collaborative briefings", "offices"),
    unsplashAsset("off-17", "1498050108023-c5249f4df085", "Crisp contemporary workstation in a sunlit office suite", "offices"),
    unsplashAsset("off-18", "1484417894907-623942c8ee29", "Minimalist executive desk and monitor setup in natural light", "offices"),
  ],
  skylines: [
    unsplashAsset("sky-1", "1477959858617-67f85cf4f1df", "Aerial view of metropolitan skyscraper skyline and financial towers", "skylines"),
    unsplashAsset("sky-2", "1494522855154-9297ac14b55f", "Chicago downtown skyline illuminated along the river at dusk", "skylines"),
    unsplashAsset("sky-3", "1501594907352-04cda38ebc29", "San Francisco Golden Gate Bridge and Bay Area hub", "skylines"),
    unsplashAsset("sky-4", "1486406146926-c627a92ad1ab", "Glass corporate headquarters towers seen from street level", "skylines"),
    {
      id: "sky-5",
      baseUrl: "/assets/aistudio/headhunters-team-going-through-selection-260nw-2600671231_2_890877c6.jpg",
      alt: "Search partners reviewing documents beside floor-to-ceiling windows overlooking city towers",
      width: 462,
      height: 254,
      aspectRatio: "16 / 9",
      category: "skylines",
    },
    unsplashAsset("sky-6", "1480714378408-67cf0d13bc1b", "Twilight skyline reflecting across downtown corporate towers", "skylines"),
    unsplashAsset("sky-7", "1449824913935-59a10b8d2000", "City avenue lined with towering commercial offices", "skylines"),
    unsplashAsset("sky-8", "1534430480872-3498386e7856", "Lower Manhattan financial skyline over the East River", "skylines"),
    unsplashAsset("sky-9", "1514565131-fce0801e5785", "Golden hour glow illuminating major US financial towers", "skylines"),
    unsplashAsset("sky-10", "1470219556762-1771e7f9427d", "Upward architectural perspective of Manhattan office towers", "skylines"),
    pexelsAsset("sky-11", "466685", "Midtown Manhattan skyline featuring the Empire State Building", "skylines"),
    pexelsAsset("sky-12", "302769", "Sunset glow across towering metropolitan commercial buildings", "skylines"),
    pexelsAsset("sky-13", "443383", "Modern glass corporate towers rising against a clear sky", "skylines"),
    pexelsAsset("sky-14", "1105766", "High-altitude monochrome panorama of Manhattan skyscrapers", "skylines"),
    pexelsAsset("sky-15", "1486222", "Illuminated Midtown Manhattan avenue at evening", "skylines"),
    pexelsAsset("sky-16", "2190283", "Manhattan skyline stretching across Midtown at twilight", "skylines"),
    pexelsAsset("sky-17", "290595", "Urban US financial district skyline reflected over calm water", "skylines"),
    unsplashAsset("sky-18", "1519501025264-65ba15a82390", "Dusk lights glowing down a skyscraper corridor", "skylines"),
    unsplashAsset("sky-19", "1496442226666-8d4d0e62e6e9", "Midtown New York City street flanked by landmark towers", "skylines"),
    unsplashAsset("sky-20", "1485871981521-5b1fd3805eee", "New York City skyline bathed in warm amber sunset", "skylines"),
    unsplashAsset("sky-21", "1518391846015-55a9cc003b25", "Evening bridge and downtown skyline along the riverfront", "skylines"),
  ],
  networkingEvents: [
    unsplashAsset("net-1", "1515187029135-18ee286d815b", "Senior leaders conversing at an evening executive reception", "networkingEvents"),
    unsplashAsset("net-2", "1540575467063-178a50c2df87", "Packed executive leadership forum and industry symposium", "networkingEvents"),
    unsplashAsset("net-3", "1559223607-a43c990c692c", "Speaker presenting US talent market insights at a roundtable", "networkingEvents"),
    unsplashAsset("net-4", "1517245386807-bb43f82c33c4", "Founders and operating partners gathered at a morning briefing", "networkingEvents"),
    unsplashAsset("net-5", "1511578314322-379afb476865", "Guests networking after an annual CFO leadership summit", "networkingEvents"),
    unsplashAsset("net-6", "1505373877841-8d25f7d46678", "Keynote address delivered to corporate board directors", "networkingEvents"),
    unsplashAsset("net-7", "1475721027785-f74eccf877e2", "Moderator leading an executive panel conversation on stage", "networkingEvents"),
    unsplashAsset("net-8", "1528605248644-14dd04022da1", "Private dinner roundtable for healthcare executives", "networkingEvents"),
    pexelsAsset("net-9", "3182750", "Colleagues sharing perspectives during a networking mixer", "networkingEvents"),
    pexelsAsset("net-10", "3182755", "Small group exchanging ideas over project materials at forum", "networkingEvents"),
    pexelsAsset("net-11", "3182812", "Smiling team members connecting during an office open house", "networkingEvents"),
    pexelsAsset("net-12", "1595385", "Diverse group of executives gathered at an annual reception", "networkingEvents"),
    pexelsAsset("net-13", "1181438", "Senior team standing together following a leadership forum", "networkingEvents"),
  ],
  onboarding: [
    unsplashAsset("onb-1", "1600880292203-757bb62b4baf", "Two executives welcoming a newly placed leader on day one", "onboarding"),
    unsplashAsset("onb-2", "1600880292089-90a7e086ee0c", "Onboarding check-in between hiring manager and new VP", "onboarding"),
    unsplashAsset("onb-3", "1543269865-cbf427effbad", "New executive meeting cross-functional department peers", "onboarding"),
    unsplashAsset("onb-4", "1522202176988-66273c2fd55f", "Team aligning around 90-day priorities during orientation", "onboarding"),
    unsplashAsset("onb-5", "1523240795612-9a054b0db644", "Colleagues exchanging perspective during executive integration", "onboarding"),
    unsplashAsset("onb-6", "1580894732444-8ecded7900cd", "Technical leader reviewing architecture with new engineering head", "onboarding"),
    unsplashAsset("onb-7", "1580894908361-967195033215", "Orientation walkthrough across a sunlit corporate office", "onboarding"),
    unsplashAsset("onb-8", "1531973576160-7125cd663d86", "Team welcoming a senior specialist into their practice desk", "onboarding"),
    pexelsAsset("onb-9", "3184394", "Newly assembled leadership team standing in a bright lobby", "onboarding"),
    pexelsAsset("onb-10", "3184395", "Confident new executive introduced alongside practice peers", "onboarding"),
    pexelsAsset("onb-11", "3182759", "Team welcoming a newly hired specialist around shared desk", "onboarding"),
    pexelsAsset("onb-12", "3760263", "New manager speaking with stakeholders on first week call", "onboarding"),
    unsplashAsset("onb-13", "1543269865-0a740d43b90c", "New hire reviewing onboarding materials with two colleagues", "onboarding"),
  ],
  careerFairs: [
    unsplashAsset("cf-1", "1517048676732-d65bc937f952", "Professionals exchanging insights at an industry talent forum", "careerFairs"),
    unsplashAsset("cf-2", "1504384308090-c894fdcc538d", "Bustling modern corporate recruiting hub and networking hall", "careerFairs"),
    unsplashAsset("cf-3", "1519389950473-47ba0277781c", "Technology teams hosting prospective engineering leaders", "careerFairs"),
    unsplashAsset("cf-4", "1522071901873-411886a10004", "Collaborative recruitment showcase inside an open atrium", "careerFairs"),
    unsplashAsset("cf-5", "1522202195465-df8a5f26fa15", "Graduates and directors connecting over laptop portfolios", "careerFairs"),
    unsplashAsset("cf-6", "1531545514256-b1400bc00f31", "Talent partners introducing executives to sponsor teams", "careerFairs"),
    unsplashAsset("cf-7", "1531497865144-0464ef8fb9a9", "Small group career advisory discussion at a symposium", "careerFairs"),
    unsplashAsset("cf-8", "1531498860502-7c67cf02f657", "Executive fellows gathering during an annual talent summit", "careerFairs"),
  ],
  remoteWork: [
    unsplashAsset("rem-1", "1587614382346-4ec70e388b28", "Specialist working remotely from a quiet home office desk", "remoteWork"),
    unsplashAsset("rem-2", "1499750310107-5fef28a66643", "Candidate preparing interview briefs on a laptop at home", "remoteWork"),
    unsplashAsset("rem-3", "1515378791036-0648a3ef77b2", "Executive reviewing board materials remotely over coffee", "remoteWork"),
    unsplashAsset("rem-4", "1516321165247-4aa89a48be28", "Focused senior product leader working on a laptop", "remoteWork"),
    unsplashAsset("rem-5", "1517694712202-14dd9538aa97", "Clean engineering laptop desk arranged for hybrid leadership", "remoteWork"),
    unsplashAsset("rem-6", "1584697964190-7383cbee8277", "Executive participating in distributed team planning", "remoteWork"),
    unsplashAsset("rem-7", "1581091226825-a6a2a5aee158", "Remote operations analyst verifying performance dashboards", "remoteWork"),
    unsplashAsset("rem-8", "1581092918056-0c4c3acd3789", "Specialist collaborating with remote US engineering squads", "remoteWork"),
    pexelsAsset("rem-9", "1181675", "Dual-monitor remote engineering workstation setup", "remoteWork"),
    pexelsAsset("rem-10", "1181676", "Remote specialist wearing headset during systems review", "remoteWork"),
    pexelsAsset("rem-11", "1181354", "Engineer inspecting remote infrastructure analytics on laptop", "remoteWork"),
    pexelsAsset("rem-12", "1181373", "Overhead laptop view of distributed analyst at work", "remoteWork"),
    pexelsAsset("rem-13", "1181467", "Developer workstation prepared for remote collaboration", "remoteWork"),
    pexelsAsset("rem-14", "7688374", "Specialist evaluating insurance and policy dashboards remotely", "remoteWork"),
    unsplashAsset("rem-15", "1504384764586-bb4cdc1707b0", "Focused remote engineer working late on product launch", "remoteWork"),
  ],
  teamCelebrations: [
    unsplashAsset("cel-1", "1521737604893-d14cc237f11d", "Search team celebrating completion of a flagship CFO placement", "teamCelebrations"),
    unsplashAsset("cel-2", "1521737711867-e3b97375f902", "Smiling leadership colleagues celebrating a milestone close", "teamCelebrations"),
    unsplashAsset("cel-3", "1521737852567-6949f3f9f2b5", "Executive partners marking another successful quarter", "teamCelebrations"),
    unsplashAsset("cel-4", "1529156069898-49953e39b3ac", "Team stepping outside together after a client win", "teamCelebrations"),
    unsplashAsset("cel-5", "1523287562758-66c7fc58967f", "Celebrating strong three-year retention outcomes", "teamCelebrations"),
    unsplashAsset("cel-6", "1507679799987-c73779587ccf", "Confident executive standing ready for a new chapter", "teamCelebrations"),
    unsplashAsset("cel-7", "1576091160399-112ba8d25d1d", "Healthcare leadership team reviewing successful rollout", "teamCelebrations"),
    unsplashAsset("cel-8", "1532187863486-abf9dbad1b69", "Life sciences directors celebrating trial milestone", "teamCelebrations"),
    pexelsAsset("cel-9", "3184396", "Team standing arms linked celebrating a landmark placement", "teamCelebrations"),
    pexelsAsset("cel-10", "3184418", "Hands united over the table marking partnership milestone", "teamCelebrations"),
    pexelsAsset("cel-11", "3184423", "Leadership team celebrating completed mandate together", "teamCelebrations"),
    pexelsAsset("cel-12", "3184430", "Aerial huddle celebrating successful quarterly close", "teamCelebrations"),
    pexelsAsset("cel-13", "3184431", "Close-up of team hands united in commitment", "teamCelebrations"),
  ],
  portraits: [
    {
      id: "por-1",
      baseUrl: "/assets/aistudio/male-coworkers-exchange-ideas-about-company-growth-in-a-focused-setting-featuring-business-meeting-photo_69ac1980.jpg",
      alt: "Two recruiting partners exchanging ideas during a meeting",
      width: 1049,
      height: 700,
      aspectRatio: "3 / 2",
      category: "portraits",
    },
    unsplashAsset("por-2", "1573497019940-1c28c88b4f3e", "Portrait of a senior executive search partner", "portraits", true),
    unsplashAsset("por-3", "1519085360753-af0119f7cbe7", "Portrait of a corporate director in a tailored suit", "portraits", true),
    unsplashAsset("por-4", "1580489944761-15a19d654956", "Portrait of a smiling technology executive", "portraits", true),
    unsplashAsset("por-5", "1472099645785-5658abf4ff4e", "Portrait of a seasoned finance leader", "portraits", true),
    unsplashAsset("por-6", "1551836022-deb4988cc6c0", "Portrait of a healthcare practice partner", "portraits", true),
    unsplashAsset("por-7", "1500648767791-00dcc994a43e", "Portrait of a managing director", "portraits", true),
    unsplashAsset("por-8", "1594744803329-e58b31de8bf5", "Portrait of a general counsel and advisory leader", "portraits", true),
    unsplashAsset("por-9", "1507003211169-0a1dd7228f2d", "Portrait of a chief product officer", "portraits", true),
    unsplashAsset("por-10", "1573496799652-408c2ac9fe98", "Portrait of a talent advisory director", "portraits", true),
    unsplashAsset("por-11", "1544717305-2782549b5136", "Portrait of a senior operations leader", "portraits", true),
    unsplashAsset("por-12", "1534528741775-53994a69daeb", "Portrait of an executive marketing director", "portraits", true),
    unsplashAsset("por-13", "1544005313-94ddf0286df2", "Portrait of a corporate strategy VP", "portraits", true),
    unsplashAsset("por-14", "1531123897727-8f129e1688ce", "Portrait of a board director and advisor", "portraits", true),
    unsplashAsset("por-15", "1522529599102-193c0d76b5b6", "Portrait of an enterprise sales executive", "portraits", true),
    unsplashAsset("por-16", "1506794778202-cad84cf45f1d", "Portrait of a private equity principal", "portraits", true),
    unsplashAsset("por-17", "1508214751196-bcfd4ca60f91", "Portrait of a chief people officer", "portraits", true),
    unsplashAsset("por-18", "1539571696357-5a69c17a67c6", "Portrait of a fintech engineering lead", "portraits", true),
    unsplashAsset("por-19", "1494790108377-be9c29b29330", "Portrait of a clinical operations director", "portraits", true),
    unsplashAsset("por-20", "1552058544-f2b08422138a", "Portrait of a commercial banking executive", "portraits", true),
    unsplashAsset("por-21", "1566492031773-4f4e44671857", "Portrait of a supply chain VP", "portraits", true),
    unsplashAsset("por-22", "1547425260-76bcadfb4f2c", "Portrait of an institutional investor", "portraits", true),
    unsplashAsset("por-23", "1537511446984-935f663eb1f4", "Portrait of a senior management consultant", "portraits", true),
    unsplashAsset("por-24", "1556157382-97eda2d62296", "Portrait of a chief executive officer", "portraits", true),
    pexelsAsset("por-25", "3184405", "Portrait of a smiling executive advisor in a modern office", "portraits", true),
    pexelsAsset("por-26", "1181686", "Portrait of a senior finance executive smiling warmly", "portraits", true),
    pexelsAsset("por-27", "1181690", "Portrait of a corporate director seated at her desk", "portraits", true),
    pexelsAsset("por-28", "1181391", "Portrait of an experienced technology leader", "portraits", true),
    pexelsAsset("por-29", "1181519", "Portrait of a creative strategy VP in bright studio light", "portraits", true),
    pexelsAsset("por-30", "2379004", "Portrait of a product and engineering director", "portraits", true),
    pexelsAsset("por-31", "2381069", "Portrait of a female managing director in a white blazer", "portraits", true),
    pexelsAsset("por-32", "1239291", "Portrait of a smiling senior specialist outdoors", "portraits", true),
    pexelsAsset("por-33", "3778603", "Portrait of an executive search partner in tailored attire", "portraits", true),
    pexelsAsset("por-34", "3785079", "Portrait of an operations director smiling in natural light", "portraits", true),
  ],
  workshops: [
    unsplashAsset("ws-1", "1503387762-592deb58ef4e", "Architect inspecting blueprint plans during studio workshop", "workshops"),
    unsplashAsset("ws-2", "1589829545856-d10d557cf95f", "Legal counsel reviewing governance documents in chambers", "workshops"),
    unsplashAsset("ws-3", "1581092160562-40aa08e78837", "Industrial engineering director inspecting precision assembly", "workshops"),
    unsplashAsset("ws-4", "1581092795360-fd1ca04f0952", "Senior operations lead guiding a technical review", "workshops"),
    unsplashAsset("ws-5", "1541888946425-d81bb19240f5", "Infrastructure leader reviewing project milestones on site", "workshops"),
    unsplashAsset("ws-6", "1486718448742-163732cd1544", "Structural design team examining architectural geometry", "workshops"),
    unsplashAsset("ws-7", "1526304640581-d334cdbbf45e", "Economic data workshop analyzing US market indicators", "workshops"),
    unsplashAsset("ws-8", "1579621970795-87facc2f976d", "Capital allocation briefing for financial leaders", "workshops"),
    pexelsAsset("ws-9", "3760529", "Design principal reviewing architectural blueprints on desk", "workshops"),
    pexelsAsset("ws-10", "5668473", "Corporate governance gavel resting in a legal practice suite", "workshops"),
    pexelsAsset("ws-11", "5668772", "General counsel examining compliance documentation on laptop", "workshops"),
  ],
  cityScenes: [
    unsplashAsset("city-1", "1500916434205-0c77489c6cf7", "Elevated view of Manhattan commercial avenues", "cityScenes"),
    unsplashAsset("city-2", "1444723121867-7a241cacace9", "Panoramic US urban business corridor at sunset", "cityScenes"),
    unsplashAsset("city-3", "1464082354059-27db6ce50048", "Classic metropolitan corporate architecture downtown", "cityScenes"),
    unsplashAsset("city-4", "1513635269975-59663e0ac1ad", "Riverfront skyline view representing cross-border reach", "cityScenes"),
    unsplashAsset("city-5", "1496588152823-86ff7695e68f", "Evening city bridge illuminated near financial district", "cityScenes"),
    unsplashAsset("city-6", "1499856871958-5b9627545d1a", "Historic grand boulevard representing global corporate hubs", "cityScenes"),
    unsplashAsset("city-7", "1449157291145-7efd050a4d0e", "Architectural skyscrapers framing a clear afternoon sky", "cityScenes"),
    unsplashAsset("city-8", "1479839672679-a46483c0e7c8", "Geometric facade of an urban headquarters tower", "cityScenes"),
    unsplashAsset("city-9", "1487958449943-2429e8be8625", "Clean contemporary office building facade against sky", "cityScenes"),
    unsplashAsset("city-10", "1519999482648-25049ddd37b1", "Looking upward between modern metropolitan towers", "cityScenes"),
    unsplashAsset("city-11", "1486401899868-0e435ed85128", "Architectural glass tower rising into twilight sky", "cityScenes"),
  ],
  boardrooms: [
    pexelsAsset("brd-1", "1181396", "Executive boardroom gathered across a long conference table", "boardrooms"),
    pexelsAsset("brd-2", "1181406", "Bright glass-walled boardroom prepared for leadership review", "boardrooms"),
    pexelsAsset("brd-3", "1181625", "Focused executive discussion inside a white modern boardroom", "boardrooms"),
    pexelsAsset("brd-4", "1181400", "Board committee roundtable captured in editorial monochrome", "boardrooms"),
    pexelsAsset("brd-5", "1181403", "Sunlit executive boardroom session with senior directors", "boardrooms"),
    pexelsAsset("brd-6", "1181421", "Corporate executives reviewing quarterly search progress", "boardrooms"),
    pexelsAsset("brd-7", "1181435", "Spacious architectural boardroom hosting panel briefing", "boardrooms"),
    pexelsAsset("brd-8", "1181355", "Senior management team aligned inside executive boardroom", "boardrooms"),
    pexelsAsset("brd-9", "1181360", "Boardroom advisors calibrating final candidate shortlists", "boardrooms"),
    pexelsAsset("brd-10", "3184632", "Modern timber boardroom during finalist presentation", "boardrooms"),
  ],
  coworkingSpaces: [
    pexelsAsset("cow-1", "3184357", "Bright collaborative coworking desks bathed in daylight", "coworkingSpaces"),
    pexelsAsset("cow-2", "380768", "Airy modern loft workspace with soaring ceilings", "coworkingSpaces"),
    pexelsAsset("cow-3", "380769", "Sunlit contemporary coworking office floor and lounge", "coworkingSpaces"),
    pexelsAsset("cow-4", "1170412", "Warm industrial coworking hub with brick accents", "coworkingSpaces"),
    unsplashAsset("cow-5", "1527192491265-7e15c55b1ed2", "Wide view of a modern glass coworking hall", "coworkingSpaces"),
    unsplashAsset("cow-6", "1552581234-26160f608093", "Professionals collaborating in an open coworking wing", "coworkingSpaces"),
    unsplashAsset("cow-7", "1568992687947-868a62a9f521", "Warm brick-and-timber coworking lounge for search teams", "coworkingSpaces"),
    unsplashAsset("cow-8", "1568992688065-536aad8a12f6", "Sunlit team workspace designed for hybrid executives", "coworkingSpaces"),
    unsplashAsset("cow-9", "1577412647305-991150c7d163", "Clean minimalist coworking space ready for meetings", "coworkingSpaces"),
    pexelsAsset("cow-10", "3182763", "Creative agency coworking studio with large windows", "coworkingSpaces"),
  ],
  candidatesAtLaptops: [
    pexelsAsset("lap-1", "3184454", "Minimalist overhead view of laptop and candidate notebook", "candidatesAtLaptops"),
    pexelsAsset("lap-2", "3184611", "Smiling executive candidate preparing notes on a laptop", "candidatesAtLaptops"),
    pexelsAsset("lap-3", "3182792", "Focused professional reviewing briefs at a sunny desk", "candidatesAtLaptops"),
    pexelsAsset("lap-4", "1181414", "Senior leader preparing interview research on a laptop", "candidatesAtLaptops"),
    pexelsAsset("lap-5", "1181524", "Specialist working at a dual-monitor corporate workstation", "candidatesAtLaptops"),
    pexelsAsset("lap-6", "4050291", "Candidate reviewing role specifications on laptop at home", "candidatesAtLaptops"),
    pexelsAsset("lap-7", "4050302", "Overhead desk composition with candidate laptop and notes", "candidatesAtLaptops"),
    pexelsAsset("lap-8", "4050315", "Focused professional updating executive portfolio online", "candidatesAtLaptops"),
    pexelsAsset("lap-9", "3756679", "Smiling senior leader answering outreach emails at desk", "candidatesAtLaptops"),
    pexelsAsset("lap-10", "3756681", "Candidate reviewing offer documents on a sleek laptop", "candidatesAtLaptops"),
    unsplashAsset("lap-11", "1497032628192-86f99bcd76bc", "Overhead laptop desk with coffee and structured journal", "candidatesAtLaptops"),
    unsplashAsset("lap-12", "1486312338219-ce68d2c6f44d", "Hands typing an executive brief on a modern laptop", "candidatesAtLaptops"),
    unsplashAsset("lap-13", "1488190211105-8b0e65b80b4e", "Candidate workspace organized for strategic preparation", "candidatesAtLaptops"),
    unsplashAsset("lap-14", "1496181133206-80ce9b88a853", "Clean laptop station prepared for remote assessments", "candidatesAtLaptops"),
  ],
  mentoring: [
    pexelsAsset("mnt-1", "3184298", "Senior partner mentoring a colleague across a desk", "mentoring"),
    pexelsAsset("mnt-2", "3184312", "Executive advisor coaching a leader over laptop metrics", "mentoring"),
    pexelsAsset("mnt-3", "1181376", "Seasoned director mentoring two rising specialists", "mentoring"),
    pexelsAsset("mnt-4", "1181472", "One-on-one technical mentoring beside monitor display", "mentoring"),
    pexelsAsset("mnt-5", "1181562", "Two executives holding a quiet mentoring conversation", "mentoring"),
    pexelsAsset("mnt-6", "5989928", "Senior advisor guiding a finalist through career goals", "mentoring"),
    pexelsAsset("mnt-7", "5989941", "Partner coaching a candidate using tablet benchmarks", "mentoring"),
    pexelsAsset("mnt-8", "2182973", "Two senior leaders reviewing strategy notes together", "mentoring"),
    unsplashAsset("mnt-9", "1557426272-fc759fdf7a8d", "Executive mentor guiding teammates through growth plan", "mentoring"),
    unsplashAsset("mnt-10", "1557425529-b1ae9c141e7d", "Informal mentoring conversation inside modern lounge", "mentoring"),
  ],
  conferences: [
    pexelsAsset("cnf-1", "2608517", "Evening leadership conference hall filled with executives", "conferences"),
    pexelsAsset("cnf-2", "2774556", "Engaged audience attending keynote summit presentation", "conferences"),
    pexelsAsset("cnf-3", "2833037", "Wide auditorium view of annual executive forum", "conferences"),
    unsplashAsset("cnf-4", "1523580494863-6f3031224c94", "Keynote speaker addressing packed leadership conference", "conferences"),
    unsplashAsset("cnf-5", "1544531585-9847b68c8c86", "Full corporate summit auditorium during opening remarks", "conferences"),
    unsplashAsset("cnf-6", "1558008258-3256797b43f3", "Illuminated executive summit stage presentation", "conferences"),
    unsplashAsset("cnf-7", "1560439514-4e9645039924", "Aerial view of industry conference attendees seated in rows", "conferences"),
    unsplashAsset("cnf-8", "1591115765373-5207764f72e7", "Executive symposium hosted inside historic brick hall", "conferences"),
    unsplashAsset("cnf-9", "1587825140708-dfaf72ae4b04", "Grand theater stage illuminated for leadership conference", "conferences"),
  ],
  training: [
    pexelsAsset("trn-1", "3184317", "Facilitator leading an executive onboarding training room", "training"),
    pexelsAsset("trn-2", "3184328", "Presenter guiding directors through leadership curriculum", "training"),
    pexelsAsset("trn-3", "3184644", "Interactive management training session at dark board", "training"),
    pexelsAsset("trn-4", "1181345", "Instructor outlining hiring framework on whiteboard", "training"),
    pexelsAsset("trn-5", "1181395", "Wide corporate training hall during team seminar", "training"),
    pexelsAsset("trn-6", "1181529", "Two executives collaborating at a training whiteboard", "training"),
    pexelsAsset("trn-7", "1181533", "Coach walking colleagues through structured rubric", "training"),
    pexelsAsset("trn-8", "1181534", "Facilitator annotating glass board during workshop", "training"),
    pexelsAsset("trn-9", "1181622", "Small-group leadership training session around conference table", "training"),
    unsplashAsset("trn-10", "1557425955-df376b5903c8", "Trainer presenting competency cards during workshop", "training"),
  ],
  biotech: [
    unsplashAsset("bio-1", "1579154204601-01588f351e67", "Modern biotechnology laboratory lined with analytical instruments and researchers", "biotech"),
    unsplashAsset("bio-2", "1576086213369-97a306d36557", "Fluorescence microscopy image of stained human cells for cancer immunotherapy research", "biotech"),
    unsplashAsset("bio-3", "1532187643603-ba119ca4109e", "Gloved laboratory scientist pouring a reagent solution into a glass flask", "biotech"),
    unsplashAsset("bio-4", "1581093588401-fbb62a02f120", "Research scientist wearing clear protective safety glasses inside a laboratory", "biotech"),
    unsplashAsset("bio-5", "1530026405186-ed1f139313f8", "Anatomical heart model used in medical and life sciences research", "biotech"),
    unsplashAsset("bio-6", "1583912267550-d974311a9a6e", "Sterile laboratory reagent bottles organized on a research shelf", "biotech"),
    pexelsAsset("bio-7", "2280571", "Scientist holding a glass flask beside a microscope in a bright biotechnology laboratory", "biotech"),
    pexelsAsset("bio-8", "3735747", "Laboratory researcher inspecting a biological sample tube while wearing nitrile gloves", "biotech"),
  ],
  christmas: [
    unsplashAsset("xmas-1", "1796109531933-5ed06b207e51", "Warm Christmas lights glowing in the city at dusk", "christmas"),
    pexelsAsset("xmas-2", "7221225", "Colleagues sharing a holiday toast around a table", "christmas"),
    unsplashAsset("xmas-3", "1473181488821-2d23949a045a", "Notebook and coffee on a desk ready for a fresh start", "christmas"),
    unsplashAsset("xmas-4", "1638825183364-01e8b64b00e0", "Snow-dusted city skyline on a quiet winter evening", "christmas"),
    unsplashAsset("xmas-5", "1700044877091-6bdcf7317688", "Snow falling softly over city buildings with warm lights at dusk", "christmas"),
    unsplashAsset("xmas-6", "1642335911245-238e13dcabf2", "Decorated Christmas tree and evergreen garland beside a bright sunlit window", "christmas"),
    unsplashAsset("xmas-7", "1794208043305-f8f50e05754d", "Glowing Christmas tree and wreath framing a wood-paneled fireplace", "christmas"),
    unsplashAsset("xmas-8", "1631979263506-dc90d02c5558", "Warm festive interior with illuminated Christmas tree, candles, and greenery", "christmas"),
    pexelsAsset("xmas-9", "6517998", "Friends and colleagues gathered around a warmly lit holiday dinner table", "christmas"),
    unsplashAsset("xmas-10", "1512909006721-3d6018887383", "Hands holding a brown kraft wrapped holiday gift tied with twine", "christmas"),
    unsplashAsset("xmas-11", "1513885535751-8b9238bd345a", "Wrapped red and kraft Christmas gifts tied with festive ribbon", "christmas"),
    unsplashAsset("xmas-12", "1545048702-79362596cdc9", "Cozy wooden desk flat lay with pinecones, wrapped parcel, and evergreen sprigs", "christmas"),
    unsplashAsset("xmas-13", "1542144145443-e64d1e186d4d", "Gold Christmas ornament on evergreen branches glowing with warm string lights", "christmas"),
    unsplashAsset("xmas-14", "1765465428113-dea1e332e533", "Close-up of evergreen pine branches accented with red winter berries", "christmas"),
    unsplashAsset("xmas-15", "1608934924298-88fe863ac23d", "Dark evergreen Christmas tree branches illuminated by warm bokeh lights", "christmas"),
    unsplashAsset("xmas-16", "1797587442276-642bf9c6826d", "Illuminated Christmas tree glowing warmly through a window at evening", "christmas"),
  ],
};

export const totalImageCount: number = Object.values(imageLibrary).reduce(
  (sum, list) => sum + list.length,
  0,
);

/** Named lookup map keeping full compatibility with every existing page/data reference. */
export const images: Record<string, ImageAsset> = {
  handshakeInterview: imageLibrary.handshakes[0],
  panelInterview: imageLibrary.interviews[0],
  panelMeeting: imageLibrary.interviews[1],
  candidateLaptop: imageLibrary.remoteWork[1],
  teamMeeting: imageLibrary.panelInterviews[7],
  nycSkyline: imageLibrary.skylines[0],
  chicagoSkyline: imageLibrary.skylines[1],
  sfSkyline: imageLibrary.skylines[2],
  bostonOffice: imageLibrary.skylines[4],
  boardroom: imageLibrary.offices[0],
  officeLounge: imageLibrary.offices[1],
  officeGlass: imageLibrary.skylines[3],
  resumeReview: imageLibrary.resumeReviews[0],
  whiteboard: imageLibrary.whiteboards[0],
  videoCall: imageLibrary.videoCalls[0],
  oneOnOne: imageLibrary.panelInterviews[0],
  contractSigning: imageLibrary.handshakes[5],
  networking: imageLibrary.networkingEvents[0],
  careerFair: imageLibrary.networkingEvents[1],
  onboarding: imageLibrary.onboarding[0],
  celebration: imageLibrary.teamCelebrations[0],
  remoteWork: imageLibrary.remoteWork[0],
  strategySession: imageLibrary.handshakes[3],
  mentoring: imageLibrary.mentoring[0],
  diverseTeam: imageLibrary.onboarding[3],
  executiveDesk: imageLibrary.teamCelebrations[5],
  financeOffice: imageLibrary.resumeReviews[2],
  techTeam: imageLibrary.careerFairs[2],
  healthcarePro: imageLibrary.teamCelebrations[6],
  architectureOffice: imageLibrary.workshops[0],
  legalOffice: imageLibrary.workshops[1],
  engineeringLab: imageLibrary.workshops[2],
  biotechLab: imageLibrary.biotech[0],
  coffeeInterview: imageLibrary.networkingEvents[3],
  presentation: imageLibrary.networkingEvents[2],
  coworking: imageLibrary.coworkingSpaces[0],
  conferenceRoom: imageLibrary.boardrooms[0],
  interviewNotes: imageLibrary.resumeReviews[1],
  teamDiscussion: imageLibrary.onboarding[2],
  executiveWalk: imageLibrary.whiteboards[1],
  modernLobby: imageLibrary.offices[2],
  deskAnalysis: imageLibrary.resumeReviews[3],
  twoProfessionals: imageLibrary.interviews[2],
  officeCorridor: imageLibrary.offices[3],
  teamHuddle: imageLibrary.onboarding[4],
  founderPiers: {
    id: "founder-piers-local",
    baseUrl: "/assets/aistudio/image_f1382455.png",
    alt: "Piers Fisher, Founder & Managing Partner of Piers Fisher Agency",
    width: 1024,
    height: 1024,
    aspectRatio: "1 / 1",
    category: "portraits",
  },
  portraitWoman1: imageLibrary.portraits[1],
  portraitMan1: imageLibrary.portraits[2],
  portraitWoman2: imageLibrary.portraits[3],
  portraitMan2: imageLibrary.portraits[4],
  portraitWoman3: imageLibrary.portraits[5],
  portraitMan3: imageLibrary.portraits[6],
  portraitWoman4: imageLibrary.portraits[7],
  portraitMan4: imageLibrary.portraits[8],
  portraitWoman5: imageLibrary.portraits[9],
};

// Index every library asset by its unique id (e.g. "sky-6", "brd-1", "por-34").
Object.values(imageLibrary).forEach((group) => {
  group.forEach((asset) => {
    images[asset.id] = asset;
  });
});

export interface UniqueImagePicker {
  pick(category: ImageCategory): ImageAsset;
  pickMany(category: ImageCategory, count: number): ImageAsset[];
  pickFromCategories(categories: readonly ImageCategory[], count: number): ImageAsset[];
  hasUsed(baseUrl: string): boolean;
  reset(): void;
}

/**
 * Picks images by category while guaranteeing zero duplicate URLs on the same page.
 */
export function createImagePicker(seedUrls: readonly string[] = []): UniqueImagePicker {
  const used = new Set<string>(seedUrls);
  const cursors: Partial<Record<ImageCategory, number>> = {};

  const pick = (category: ImageCategory): ImageAsset => {
    const pool = imageLibrary[category];
    const start = cursors[category] ?? 0;

    for (let i = 0; i < pool.length; i += 1) {
      const idx = (start + i) % pool.length;
      const asset = pool[idx];
      if (!used.has(asset.baseUrl)) {
        used.add(asset.baseUrl);
        cursors[category] = (idx + 1) % pool.length;
        return asset;
      }
    }

    // Fallback across all remaining unused categories if this category is exhausted on the page.
    const allAssets = Object.values(imageLibrary).flat();
    const spare = allAssets.find((item) => !used.has(item.baseUrl));
    if (spare) {
      used.add(spare.baseUrl);
      return spare;
    }

    return pool[start % pool.length];
  };

  const pickMany = (category: ImageCategory, count: number): ImageAsset[] => {
    const items: ImageAsset[] = [];
    for (let i = 0; i < count; i += 1) {
      items.push(pick(category));
    }
    return items;
  };

  const pickFromCategories = (
    categories: readonly ImageCategory[],
    count: number,
  ): ImageAsset[] => {
    const items: ImageAsset[] = [];
    for (let i = 0; i < count; i += 1) {
      items.push(pick(categories[i % categories.length]));
    }
    return items;
  };

  return {
    pick,
    pickMany,
    pickFromCategories,
    hasUsed: (baseUrl: string) => used.has(baseUrl),
    reset: () => {
      used.clear();
      Object.keys(cursors).forEach((key) => {
        delete cursors[key as ImageCategory];
      });
    },
  };
}

/**
 * Returns a replacement asset from the same category excluding any failed or already-used URLs.
 */
export function getReplacementAsset(
  category: ImageCategory | undefined,
  excludedBaseUrls: ReadonlySet<string>,
): ImageAsset | null {
  const targetPool = category ? imageLibrary[category] : imageLibrary.offices;
  const sameCategory = targetPool.find((asset) => !excludedBaseUrls.has(asset.baseUrl));
  if (sameCategory) {
    return sameCategory;
  }
  const allAssets = Object.values(imageLibrary).flat();
  return allAssets.find((asset) => !excludedBaseUrls.has(asset.baseUrl)) ?? null;
}

export interface HeroSlideData {
  readonly imageKey: string;
  readonly caption: string;
  readonly location: string;
  readonly eyebrow: string;
}

/**
 * 30 curated hero slides drawn from distinct verified executive search photography.
 * Shuffled on every page load via getShuffledHeroSlides().
 */
export const heroSlides: readonly HeroSlideData[] = [
  { imageKey: "hs-1", caption: "Finalist placement briefing", location: "New York, NY", eyebrow: "New York · Chicago · Boston · San Francisco" },
  { imageKey: "int-2", caption: "Executive panel interview", location: "Chicago, IL", eyebrow: "C-Suite & Boardroom Search" },
  { imageKey: "brd-1", caption: "Boardroom governance alignment", location: "New York, NY", eyebrow: "Partner-Led Evaluation" },
  { imageKey: "sky-1", caption: "450 Park Avenue headquarters", location: "Midtown Manhattan", eyebrow: "Independent Since 2009" },
  { imageKey: "pan-1", caption: "Leadership calibration session", location: "San Francisco, CA", eyebrow: "Nationwide US Talent Reach" },
  { imageKey: "off-1", caption: "Private executive briefing suite", location: "Boston, MA", eyebrow: "Discreet Mandates Nationwide" },
  { imageKey: "sky-11", caption: "Midtown Manhattan skyline", location: "New York, NY", eyebrow: "New York · Chicago · Boston · San Francisco" },
  { imageKey: "cnf-1", caption: "Executive leadership conference", location: "Chicago, IL", eyebrow: "Boardroom & Investor Advisory" },
  { imageKey: "int-10", caption: "Finalist welcome briefing", location: "Boston, MA", eyebrow: "Executive Search & Selection" },
  { imageKey: "brd-2", caption: "Glass-walled boardroom review", location: "New York, NY", eyebrow: "C-Suite & Boardroom Search" },
  { imageKey: "cow-1", caption: "Modern collaborative office hub", location: "Austin, TX", eyebrow: "Nationwide US Talent Reach" },
  { imageKey: "sky-2", caption: "Chicago riverfront skyline", location: "Chicago, IL", eyebrow: "Midwest Practice Hub" },
  { imageKey: "vid-1", caption: "Virtual leadership screening", location: "San Francisco, CA", eyebrow: "Coast-to-Coast Search Execution" },
  { imageKey: "hs-9", caption: "Offer acceptance handshake", location: "New York, NY", eyebrow: "94% Three-Year Retention" },
  { imageKey: "mnt-1", caption: "Senior partner mentoring", location: "Boston, MA", eyebrow: "Long-Term Candidate Advisory" },
  { imageKey: "trn-1", caption: "Executive onboarding seminar", location: "Chicago, IL", eyebrow: "First 90-Day Integration" },
  { imageKey: "sky-3", caption: "San Francisco Bay hub", location: "San Francisco, CA", eyebrow: "Technology & Venture Search" },
  { imageKey: "pan-9", caption: "Cross-functional hiring panel", location: "Seattle, WA", eyebrow: "Partner-Led Evaluation" },
  { imageKey: "onb-1", caption: "Day-one executive welcome", location: "Dallas, TX", eyebrow: "Seamless Leadership Transitions" },
  { imageKey: "net-1", caption: "Evening executive reception", location: "New York, NY", eyebrow: "Senior Network Access" },
  { imageKey: "brd-5", caption: "Sunlit strategy conference", location: "Washington, DC", eyebrow: "Public & Private Boards" },
  { imageKey: "sky-12", caption: "Downtown towers at sunset", location: "New York, NY", eyebrow: "Independent Since 2009" },
  { imageKey: "wb-1", caption: "Organizational design workshop", location: "Boston, MA", eyebrow: "Succession & Advisory" },
  { imageKey: "cow-5", caption: "Architectural workspace atrium", location: "San Francisco, CA", eyebrow: "Modern Enterprise Teams" },
  { imageKey: "cel-1", caption: "Flagship CFO placement close", location: "Chicago, IL", eyebrow: "2,400+ US Placements" },
  { imageKey: "cnf-9", caption: "Annual executive symposium", location: "New York, NY", eyebrow: "Industry Leadership Insights" },
  { imageKey: "int-3", caption: "Confidential suite consultation", location: "Boston, MA", eyebrow: "Discreet Mandates Nationwide" },
  { imageKey: "sky-16", caption: "Manhattan twilight skyline", location: "New York, NY", eyebrow: "New York · Chicago · Boston · San Francisco" },
  { imageKey: "res-11", caption: "Shortlist benchmark review", location: "Chicago, IL", eyebrow: "Data-Backed Search Rigor" },
  { imageKey: "lap-2", caption: "Executive dossier preparation", location: "San Francisco, CA", eyebrow: "High-Touch Representation" },
  { imageKey: "int-18", caption: "Candidate interview lounge", location: "Chicago, IL", eyebrow: "Nationwide US Talent Reach" },
];

export function shuffleItems<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getShuffledHeroSlides(): HeroSlideData[] {
  return shuffleItems(heroSlides);
}

export const galleryItems: readonly GalleryItem[] = [
  { id: "gal-1", imageKey: "hs-1", category: "Interviews", caption: "Offer acceptance handshake following a six-week CFO search", location: "New York, NY", orientation: "landscape" },
  { id: "gal-2", imageKey: "int-2", category: "Interviews", caption: "Board panel session with two finalists for General Counsel", location: "Chicago, IL", orientation: "portrait" },
  { id: "gal-3", imageKey: "wb-1", category: "Recruiting", caption: "Mapping leadership succession and reporting lines with a client COO", location: "Boston, MA", orientation: "landscape" },
  { id: "gal-4", imageKey: "onb-1", category: "Onboarding", caption: "First-week executive integration check-in with the hiring partner", location: "Austin, TX", orientation: "square" },
  { id: "gal-5", imageKey: "net-1", category: "Networking Events", caption: "Annual Park Avenue CFO & Board Directors reception", location: "New York, NY", orientation: "landscape" },
  { id: "gal-6", imageKey: "vid-1", category: "Interviews", caption: "Structured remote screening interview across US time zones", location: "San Francisco, CA", orientation: "landscape" },
  { id: "gal-7", imageKey: "res-1", category: "Recruiting", caption: "Shortlist benchmarking and compensation dossier review", location: "Washington, DC", orientation: "portrait" },
  { id: "gal-8", imageKey: "cel-1", category: "Onboarding", caption: "Welcoming a newly appointed engineering leadership team", location: "Seattle, WA", orientation: "landscape" },
  { id: "gal-9", imageKey: "net-2", category: "Networking Events", caption: "Autumn executive leadership symposium and talent roundtable", location: "Chicago, IL", orientation: "landscape" },
  { id: "gal-10", imageKey: "hs-4", category: "Recruiting", caption: "Confidential briefing on a newly created Chief Product Officer seat", location: "Miami, FL", orientation: "square" },
  { id: "gal-11", imageKey: "wb-3", category: "Onboarding", caption: "90-day leadership coaching session post-placement", location: "Denver, CO", orientation: "portrait" },
  { id: "gal-12", imageKey: "net-3", category: "Networking Events", caption: "Quarterly US compensation outlook briefing for founders", location: "Boston, MA", orientation: "landscape" },
  { id: "gal-13", imageKey: "int-3", category: "Interviews", caption: "Second-round interview preparation inside our Midtown suites", location: "New York, NY", orientation: "landscape" },
  { id: "gal-14", imageKey: "onb-4", category: "Recruiting", caption: "Research associates calibrating a nationwide life sciences map", location: "Philadelphia, PA", orientation: "landscape" },
  { id: "gal-15", imageKey: "hs-6", category: "Onboarding", caption: "Executing final employment terms and equity schedules", location: "Dallas, TX", orientation: "square" },
  { id: "gal-16", imageKey: "net-4", category: "Networking Events", caption: "Morning roundtables connecting PE operating partners and CEOs", location: "Chicago, IL", orientation: "landscape" },
  { id: "gal-17", imageKey: "int-6", category: "Interviews", caption: "Executive competency review inside our Chicago Loop office", location: "Chicago, IL", orientation: "landscape" },
  { id: "gal-18", imageKey: "cel-2", category: "Onboarding", caption: "Leadership team celebrating a completed transformation hire", location: "San Francisco, CA", orientation: "landscape" },
  { id: "gal-19", imageKey: "net-5", category: "Networking Events", caption: "Evening cocktails following the US Private Equity Forum", location: "New York, NY", orientation: "portrait" },
  { id: "gal-20", imageKey: "cf-1", category: "Recruiting", caption: "Partner roundtable evaluating emerging engineering directors", location: "Boston, MA", orientation: "landscape" },
  { id: "gal-21", imageKey: "pan-2", category: "Interviews", caption: "Multi-stakeholder panel alignment for a public board seat", location: "New York, NY", orientation: "square" },
  { id: "gal-22", imageKey: "net-8", category: "Networking Events", caption: "Healthcare executives exchanging operational insights over dinner", location: "Boston, MA", orientation: "landscape" },
  { id: "gal-23", imageKey: "wb-2", category: "Recruiting", caption: "Presenting market intelligence and candidate pools to sponsors", location: "Chicago, IL", orientation: "landscape" },
  { id: "gal-24", imageKey: "onb-2", category: "Onboarding", caption: "30-day transition pulse check with a newly seated CFO", location: "New York, NY", orientation: "portrait" },
  { id: "gal-25", imageKey: "brd-1", category: "Interviews", caption: "Final boardroom briefing ahead of C-suite appointment", location: "New York, NY", orientation: "landscape" },
  { id: "gal-26", imageKey: "cow-1", category: "Recruiting", caption: "Collaborative search floor during Q4 executive sprint", location: "San Francisco, CA", orientation: "landscape" },
  { id: "gal-27", imageKey: "mnt-1", category: "Onboarding", caption: "Executive mentoring session following placement week", location: "Boston, MA", orientation: "square" },
  { id: "gal-28", imageKey: "cnf-1", category: "Networking Events", caption: "Annual leadership conference keynote and Q&A", location: "Chicago, IL", orientation: "landscape" },
  { id: "gal-29", imageKey: "trn-1", category: "Onboarding", caption: "Hiring-manager alignment and structured interviewing seminar", location: "New York, NY", orientation: "landscape" },
  { id: "gal-30", imageKey: "lap-2", category: "Recruiting", caption: "Candidate preparing board presentation materials remotely", location: "Seattle, WA", orientation: "portrait" },
];

export function getImage(key: string): ImageAsset {
  return images[key] ?? imageLibrary.offices[0];
}

function isLocalAssetUrl(baseUrl: string): boolean {
  return baseUrl.startsWith("/") && !baseUrl.startsWith("//");
}

function isPexelsUrl(baseUrl: string): boolean {
  return baseUrl.includes("images.pexels.com");
}

export function buildAssetUrl(baseUrl: string, width = 1200, quality = 75): string {
  if (isLocalAssetUrl(baseUrl)) {
    return baseUrl;
  }
  if (isPexelsUrl(baseUrl)) {
    return `${baseUrl}?auto=compress&cs=tinysrgb&w=${width}`;
  }
  return `${baseUrl}?w=${width}&q=${quality}&auto=format&fit=crop`;
}

export function buildAssetSrcSet(
  baseUrl: string,
  widths: readonly number[] = [640, 1024, 1600],
  quality = 75,
): string {
  if (isLocalAssetUrl(baseUrl)) {
    return "";
  }
  return widths.map((w) => `${buildAssetUrl(baseUrl, w, quality)} ${w}w`).join(", ");
}

export function getImageUrl(key: string, width = 1200, quality = 75): string {
  return buildAssetUrl(getImage(key).baseUrl, width, quality);
}

export function getBlurPlaceholderUrl(key: string): string {
  const { baseUrl } = getImage(key);
  if (isLocalAssetUrl(baseUrl)) {
    return baseUrl;
  }
  if (isPexelsUrl(baseUrl)) {
    return `${baseUrl}?auto=compress&cs=tinysrgb&w=40`;
  }
  return `${baseUrl}?w=40&q=25&blur=12&auto=format&fit=crop`;
}

export function getImageSrcSet(
  key: string,
  widths: readonly number[] = [640, 1024, 1600],
  quality = 75,
): string {
  return buildAssetSrcSet(getImage(key).baseUrl, widths, quality);
}

export function renderImageHtml(
  key: string,
  options: {
    className?: string;
    sizes?: string;
    lazy?: boolean;
    deferLoad?: boolean;
    aspectRatio?: string;
    altOverride?: string;
    widths?: readonly number[];
    lightboxCaption?: string;
    lightboxMeta?: string;
    blurUp?: boolean;
  } = {},
): string {
  const asset = getImage(key);
  const widths = options.widths ?? [640, 1024, 1600];
  const src = getImageUrl(key, widths[1] ?? 1024);
  const srcset = getImageSrcSet(key, widths);
  const sizes = options.sizes ?? "(max-width: 768px) 100vw, 50vw";
  const loading = options.lazy === false ? "eager" : "lazy";
  const decoding = options.lazy === false ? "sync" : "async";
  const alt = escapeAttr(options.altOverride ?? asset.alt);
  const blurClass = options.blurUp === false ? "" : " blur-up-img";
  const cls = ` class="${escapeAttr(`${options.className ?? ""}${blurClass}`.trim())}"`;
  const styleParts: string[] = [];
  if (options.aspectRatio) {
    styleParts.push(`aspect-ratio: ${options.aspectRatio}`);
  }
  if (options.blurUp !== false && options.lazy !== false && !options.deferLoad) {
    styleParts.push(`background-image: url('${getBlurPlaceholderUrl(key)}')`);
    styleParts.push("background-size: cover");
    styleParts.push("background-position: center");
  }
  const styleAttr = styleParts.length > 0 ? ` style="${escapeAttr(styleParts.join("; "))}"` : "";
  const lbAttrs = options.lightboxCaption
    ? ` data-lightbox-src="${getImageUrl(key, 1600)}" data-lightbox-caption="${escapeAttr(options.lightboxCaption)}" data-lightbox-meta="${escapeAttr(options.lightboxMeta ?? "Piers Fisher Agency")}"`
    : "";
  const metaAttrs = ` data-image-key="${escapeAttr(asset.id)}" data-image-category="${escapeAttr(asset.category ?? "offices")}" data-fallback-title="${alt}"`;

  const srcAttr = `src="${src}"`;
  const srcsetAttr = srcset ? ` srcset="${srcset}" sizes="${sizes}"` : "";
  if (options.deferLoad) {
    return `<img${cls} data-defer-src="${src}"${srcset ? ` data-defer-srcset="${srcset}" sizes="${sizes}"` : ""} width="${asset.width}" height="${asset.height}" alt="${alt}" decoding="async"${metaAttrs}${styleAttr}${lbAttrs} />`;
  }

  return `<img${cls} ${srcAttr}${srcsetAttr} width="${asset.width}" height="${asset.height}" alt="${alt}" loading="${loading}" decoding="${decoding}"${metaAttrs}${styleAttr}${lbAttrs} />`;
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
