import React from "react";
import { Composition, Series } from "remotion";
import { BlurSlideWords, BlurSlideWordsProps } from "./animations/BlurSlideWords";
import { BlurSlideWordsSolid } from "./animations/BlurSlideWordsSolid";
import { GlowTitle, GlowTitleProps } from "./animations/GlowTitle";
import { LetterReveal, LetterRevealProps } from "./animations/LetterReveal";
import { PromptBar, PromptBarProps } from "./animations/PromptBar";
import { TextGarden, TextGardenProps } from "./animations/TextGarden";
import { WordByWord, WordByWordProps, calculateWordByWordMetadata } from "./animations/WordByWord";
import { GradientTitle, GradientTitleProps } from "./animations/GradientTitle";
import { NeonSign, NeonSignProps } from "./animations/NeonSign";
import { TextReveal, TextRevealProps } from "./animations/TextReveal";
import { BoldPunch, BoldPunchProps, calculateBoldPunchMetadata } from "./animations/BoldPunch";
import { KineticStack, KineticStackProps } from "./animations/KineticStack";
import { PromoLockup, PromoLockupProps, calculatePromoLockupMetadata } from "./animations/PromoLockup";
import { EditorialWords, EditorialWordsProps, calculateEditorialWordsMetadata } from "./animations/EditorialWords";
import { PhotoCollage3D, PhotoCollage3DProps, calculatePhotoCollage3DMetadata } from "./animations/PhotoCollage3D";
import { PhotoCarousel3D, PhotoCarousel3DProps, calculatePhotoCarousel3DMetadata } from "./animations/PhotoCarousel3D";
import { PhotoFan, PhotoFanProps, calculatePhotoFanMetadata } from "./animations/PhotoFan";
import { ProfileCard, ProfileCardProps, profileCardSeconds } from "./animations/ProfileCard";
import { PixelTitle, PixelTitleProps, pixelTitleSeconds } from "./animations/PixelTitle";
import { PillBoost, PillBoostProps, pillBoostSeconds } from "./animations/PillBoost";
import { PhotoPopCaption, PhotoPopCaptionProps, photoPopCaptionSeconds } from "./animations/PhotoPopCaption";
import { LightningSurge, LightningSurgeProps, lightningSurgeSeconds } from "./animations/LightningSurge";
import { SocialBadge, SocialBadgeProps, socialBadgeSeconds } from "./animations/SocialBadge";
import { PlayerCard, PlayerCardProps, playerCardSeconds } from "./animations/PlayerCard";
import { InviteCard, InviteCardProps, inviteCardSeconds } from "./animations/InviteCard";
import { ClipTransitions, ClipTransitionsProps, calculateClipTransitionsMetadata } from "./animations/ClipTransitions";
import { EditPlan, EditPlanProps, calculateEditPlanMetadata } from "./EditPlan";

const W = 1920;
const H = 1080;
const FPS = 30;

const blurDefaults: BlurSlideWordsProps = { words: ["Plan.", "Build.", "Launch."] };
const promptDefaults: PromptBarProps = { prompt: "Design a launch video for my new app", buttonLabel: "Generate" };
const titleDefaults: GlowTitleProps = { title: "Your Product, Supercharged", emphasis: "Supercharged", subtitle: "Smart tools for modern teams" };
const letterDefaults: LetterRevealProps = { text: "Meet the Future of Work" };
const banglaDefaults: LetterRevealProps = { text: "ভবিষ্যৎ এখন তোমার হাতে" };
const gardenDefaults: TextGardenProps = { text: "Grow your story", palette: "roseNoir" };
const gardenVerticalDefaults: TextGardenProps = { text: "গল্প\nফুটে উঠুক", palette: "paper" };
const editorialDefaults: EditorialWordsProps = {
  text: "Wait, how are these words moving?\nright behind my *head?*\nit dodges every *button* on screen\nmy captions *never* sit still\n10x faster edits\nnow watch it *move*\nmade with *motion* kit",
};
const collageDefaults: PhotoCollage3DProps = { title: "Ayesha & Rahim", subtitle: "12 . 02 . 2027  ·  Dhaka" };
const carouselDefaults: PhotoCarousel3DProps = { title: "Our Wedding Story", subtitle: "Ayesha & Rahim · 2027", labels: ["Haldi", "Mehndi", "The Vows", "Reception", "Family", "Dance night", "First look", "Forever"] };
const fanDefaults: PhotoFanProps = { title: "The Wedding Album", subtitle: "Ayesha & Rahim · 2027" };
const fanBnDefaults: PhotoFanProps = { title: "বিয়ের অ্যালবাম", subtitle: "আয়েশা ও রহিম", frame: "gold", accent: "#e0a63a" };
const profileDefaults: ProfileCardProps = {
  brand: "IRONFIT",
  people: [
    { name: "Rafi Ahmed", tag: "Physique", about: "IronFit finds rising bodybuilding talent and gives them the coaching, support and stage they need to grow and win", src: "demo/athlete-1.mp4", cutout: "demo/athlete-1.cutout.webm" },
    { name: "Nadia Islam", tag: "Boxing", about: "Six years in the ring, two national titles and a training plan that never takes a day off", src: "demo/athlete-2.mp4", cutout: "demo/athlete-2.cutout.webm", scale: 0.72 },
  ],
};
const profileBnDefaults: ProfileCardProps = {
  brand: "শক্তি",
  people: [
    { name: "রাফি আহমেদ", tag: "ফিজিক", about: "নতুন বডিবিল্ডিং প্রতিভা খুঁজে বের করি, দিই কোচিং, সাপোর্ট আর এগিয়ে যাওয়ার মঞ্চ", src: "demo/athlete-1.mp4", cutout: "demo/athlete-1.cutout.webm" },
    { name: "নাদিয়া ইসলাম", tag: "বক্সিং", about: "রিংয়ে ছয় বছর, দুটো জাতীয় শিরোপা, আর এমন এক রুটিন যা একদিনও থামে না", src: "demo/athlete-2.mp4", cutout: "demo/athlete-2.cutout.webm", scale: 0.72 },
  ],
};
const pixelDefaults: PixelTitleProps = { lead: "What is", word: "Creatine", label: "What's it used for?", src: "demo/talk.mp4", cutout: "demo/talk.cutout.webm", head: [0.51, 0.35, 0.12] };
const pixelBnDefaults: PixelTitleProps = { lead: "কী এই", word: "ক্রিয়েটিন", label: "কেন খাবো?", src: "demo/talk.mp4", cutout: "demo/talk.cutout.webm", head: [0.51, 0.35, 0.12] };
const pillDefaults: PillBoostProps = { script: "Looking", line: "for an *energy*", big: "BOOST", src: "demo/boost.mp4", cutout: "demo/boost.cutout.webm", head: [0.5, 0.2, 0.2] };
const pillBnDefaults: PillBoostProps = { script: "খুঁজছেন", line: "একটু *শক্তি*?", big: "বুস্ট", src: "demo/boost.mp4", cutout: "demo/boost.cutout.webm", head: [0.5, 0.2, 0.2] };
const popPhotos = ["demo/gym-1.jpg", "demo/gym-2.jpg", "demo/gym-3.jpg", "demo/gym-4.jpg"];
const popDefaults: PhotoPopCaptionProps = { lead: "You can't miss these insane", big: "GYMS", small: "in", script: "Dhaka", photos: popPhotos, src: "demo/studio.mp4", cutout: "demo/studio.cutout.webm", scale: 0.8 };
const popBnDefaults: PhotoPopCaptionProps = { lead: "ঢাকার এই দারুণ", big: "জিমগুলো", small: "", script: "মিস করবেন না!", photos: popPhotos, src: "demo/studio.mp4", cutout: "demo/studio.cutout.webm", scale: 0.8 };
const surgeDefaults: LightningSurgeProps = { name: "Rafi Ahmed", sub: "Head Coach · IronFit", src: "demo/stand.mp4", cutout: "demo/stand.cutout.webm", head: [0.478, 0.29, 0.075], feet: 0.97, scale: 0.7 };
const surgeBnDefaults: LightningSurgeProps = { name: "রাফি আহমেদ", sub: "হেড কোচ · আয়রনফিট", src: "demo/stand.mp4", cutout: "demo/stand.cutout.webm", head: [0.478, 0.29, 0.075], feet: 0.97, scale: 0.7 };
const badgeDefaults: SocialBadgeProps = { name: "IronFit Studio", sub: "Rafi Ahmed · Head Coach", stars: 3 };
const badgeBnDefaults: SocialBadgeProps = { name: "আয়রনফিট স্টুডিও", sub: "রাফি আহমেদ · হেড কোচ", stars: 3 };
const cardDefaults: PlayerCardProps = { name: "Rafi", rating: "99", position: "PRO", title: "IRONFIT", signature: "Rafi Ahmed", src: "demo/stand.mp4", cutout: "demo/stand.cutout.webm", head: [0.478, 0.29, 0.075], feet: 0.97, scale: 0.7 };
const cardBnDefaults: PlayerCardProps = { name: "রাফি", rating: "৯৯", position: "প্রো", title: "আয়রনফিট", signature: "রাফি আহমেদ", src: "demo/stand.mp4", cutout: "demo/stand.cutout.webm", head: [0.478, 0.29, 0.075], feet: 0.97, scale: 0.7 };
const inviteDefaults: InviteCardProps = { name: "Rafiq Ahmed", title: "Free trial week", tag: "Invite", item: "Welcome gift", itemSub: "7 days free at IronFit", itemTag: "Pro", yes: "Join now", no: "Later", src: "demo/talk.mp4", cutout: "demo/talk.cutout.webm", head: [0.51, 0.35, 0.12] };
const inviteBnDefaults: InviteCardProps = { name: "রফিক আহমেদ", title: "এক সপ্তাহ ফ্রি", tag: "আমন্ত্রণ", item: "উপহার", itemSub: "আয়রনফিটে ৭ দিন ফ্রি", itemTag: "প্রো", yes: "যোগ দিন", no: "পরে", src: "demo/talk.mp4", cutout: "demo/talk.cutout.webm", head: [0.51, 0.35, 0.12] };
const secMeta = <P,>(f: (p: P) => number) => ({ props }: { props: P }) => ({ durationInFrames: Math.max(1, Math.round(f(props) * FPS)) });
const transitionsDefaults: ClipTransitionsProps = { clips: ["collage/sample-1.jpg", "collage/sample-2.jpg", "collage/sample-3.jpg", "collage/sample-4.jpg", "collage/sample-5.jpg", "collage/sample-6.jpg", "collage/sample-7.jpg", "collage/sample-8.jpg", "collage/sample-1.jpg"], style: "auto", hold: 1.1, showNames: true };
const carouselBnDefaults: PhotoCarousel3DProps = { title: "আমাদের বিয়ের গল্প", subtitle: "আয়েশা ও রহিম", labels: ["গায়ে হলুদ", "মেহেদি", "বিয়ে", "বৌভাত", "পরিবার", "নাচের রাত", "প্রথম দেখা", "চিরকাল"], frame: "gold" };
const collageBnDefaults: PhotoCollage3DProps = { title: "আয়েশা ও রহিম", subtitle: "শুভ বিবাহ · ১২ ফেব্রুয়ারি", frame: "gold" };
const editorialBnDefaults: EditorialWordsProps = {
  text: "দাঁড়াও, লেখাগুলো এভাবে নড়ছে কীভাবে?\nগল্পের ভেতরে *গল্প*\nপ্রতিটা শব্দ নিজের *জায়গা* খুঁজে নেয়\nআমার লেখা *কখনো* থামে না\n১০x দ্রুত এডিট\nএবার দেখো *ম্যাজিক*\nনিজের হাতে *বানাও* সহজে",
};
const wordDefaults: WordByWordProps = {
  text: "আজকে দেখাবো কিভাবে মাত্র পাঁচ মিনিটে একটা ভাইরাল ভিডিও বানানো যায়।",
  keywords: ["ভাইরাল"],
};
const wordPopDefaults: WordByWordProps = {
  text: "This is how you make a viral reel in five minutes.",
  style: "pop",
  wordMs: 330,
  keywords: ["viral"],
  position: "center",
};
const gradientDefaults: GradientTitleProps = { text: "Create Something\nBeautiful", subtitle: "Design that moves people" };
const gradientBnDefaults: GradientTitleProps = { text: "স্বপ্ন দেখো\nবড় করে", subtitle: "নতুন শুরু আজ থেকেই" };
const neonDefaults: NeonSignProps = { text: "OPEN LATE", subtitle: "Night Edition" };
const neonBnDefaults: NeonSignProps = { text: "আজ রাতে", subtitle: "লাইভ শো", color: "#ff3ec8" };
const revealDefaults: TextRevealProps = { text: "Every Frame Tells\na Story", emphasis: "Story", effect: "mask" };
const revealBnDefaults: TextRevealProps = { text: "প্রতিটা ফ্রেমে\nএকটা গল্প", emphasis: "গল্প", effect: "blur", by: "letter" };
const punchDefaults: BoldPunchProps = { words: ["Big", "Sale", "Today", "Only"] };
const punchBnDefaults: BoldPunchProps = { words: ["বিশাল", "ছাড়", "শুধু", "আজকে"] };
const stackDefaults: KineticStackProps = { text: "Make\nYour Story\nMove" };
const stackBnDefaults: KineticStackProps = { text: "গল্পটা\nএবার\nনড়ে উঠুক" };
const promoDefaults: PromoLockupProps = {
  scenes: [
    { lines: ["*Grow*", "your", "brand"] },
    { side: "motion *design*", lines: ["We", "make it", "*move*"] },
    { style: "ring", lines: ["Logo|Motion|3D", "animation"], ms: 2200 },
    { lines: ["Brand {films|& ads}", "*Reels*"] },
    { style: "burst", flood: true, lines: ["Launch", "{teasers|and promos}"] },
    { lines: ["*Kinetic* {type|& motion}", "that sells"] },
  ],
  cta: { label: "Let's talk", lines: ["hello@yourstudio.com", "@yourstudio"] },
};
const promoBnDefaults: PromoLockupProps = {
  scenes: [
    { lines: ["*ব্যবসা*", "বাড়াও", "ভিডিও দিয়ে"] },
    { side: "মোশন *ডিজাইন*", lines: ["আমরা", "গল্পকে", "*নড়াই*"] },
    { style: "ring", lines: ["লোগো|মোশন|থ্রিডি", "অ্যানিমেশন"], ms: 2200 },
    { style: "burst", flood: true, lines: ["রিলস", "{বিজ্ঞাপন|আর প্রোমো}"] },
  ],
  cta: { label: "যোগাযোগ", lines: ["০১৭০০-০০০০০০", "www.yourstudio.com"] },
};
// Sample brand: the logo in public/sample-logo.svg, a blue accent
const promoBrandDefaults: PromoLockupProps = {
  logo: "sample-logo.svg",
  accent: "#2f6bff",
  scenes: [
    { style: "logo", lines: ["presents"] },
    { lines: ["*Ideas*", "that", "move"] },
    { style: "ring", logo: true, lines: ["since 2020"] },
    { style: "burst", flood: true, lines: ["Design", "{that|lasts}"] },
  ],
  cta: { label: "Work with us", lines: ["hello@nova.studio"] },
};
const editPlanDefaults: EditPlanProps = {
  duration: 8,
  items: [
    { animation: "GlowTitle", start: 0.5, props: { title: "Your Product, Supercharged", emphasis: "Supercharged" } },
    { animation: "LetterReveal", start: 4.5, duration: 3, props: { text: "ভবিষ্যৎ এখন তোমার হাতে" } },
  ],
};

const Showcase: React.FC = () => (
  <Series>
    <Series.Sequence durationInFrames={80}><BlurSlideWords {...blurDefaults} /></Series.Sequence>
    <Series.Sequence durationInFrames={120}><PromptBar {...promptDefaults} /></Series.Sequence>
    <Series.Sequence durationInFrames={90}><GlowTitle {...titleDefaults} /></Series.Sequence>
    <Series.Sequence durationInFrames={80}><LetterReveal {...letterDefaults} /></Series.Sequence>
    <Series.Sequence durationInFrames={80}><LetterReveal {...banglaDefaults} /></Series.Sequence>
    <Series.Sequence durationInFrames={150}><TextGarden {...gardenDefaults} /></Series.Sequence>
    <Series.Sequence durationInFrames={105}><GradientTitle {...gradientDefaults} /></Series.Sequence>
    <Series.Sequence durationInFrames={120}><NeonSign {...neonDefaults} /></Series.Sequence>
    <Series.Sequence durationInFrames={90}><TextReveal {...revealDefaults} /></Series.Sequence>
    <Series.Sequence durationInFrames={75}><BoldPunch {...punchDefaults} /></Series.Sequence>
    <Series.Sequence durationInFrames={120}><KineticStack {...stackDefaults} /></Series.Sequence>
  </Series>
);

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Showcase" component={Showcase} durationInFrames={1110} fps={FPS} width={W} height={H} />
    <Composition id="WordByWord" component={WordByWord} durationInFrames={150} fps={FPS} width={1080} height={1920} defaultProps={wordDefaults} calculateMetadata={calculateWordByWordMetadata} />
    <Composition id="WordByWordPop" component={WordByWord} durationInFrames={120} fps={FPS} width={W} height={H} defaultProps={wordPopDefaults} calculateMetadata={calculateWordByWordMetadata} />
    <Composition id="TextGarden" component={TextGarden} durationInFrames={150} fps={FPS} width={W} height={H} defaultProps={gardenDefaults} />
    <Composition id="TextGardenVertical" component={TextGarden} durationInFrames={150} fps={FPS} width={1080} height={1920} defaultProps={gardenVerticalDefaults} />
    <Composition id="GradientTitle" component={GradientTitle} durationInFrames={105} fps={FPS} width={W} height={H} defaultProps={gradientDefaults} />
    <Composition id="GradientTitleBangla" component={GradientTitle} durationInFrames={105} fps={FPS} width={1080} height={1920} defaultProps={gradientBnDefaults} />
    <Composition id="NeonSign" component={NeonSign} durationInFrames={120} fps={FPS} width={W} height={H} defaultProps={neonDefaults} />
    <Composition id="NeonSignBangla" component={NeonSign} durationInFrames={120} fps={FPS} width={1080} height={1920} defaultProps={neonBnDefaults} />
    <Composition id="TextReveal" component={TextReveal} durationInFrames={90} fps={FPS} width={W} height={H} defaultProps={revealDefaults} />
    <Composition id="TextRevealBangla" component={TextReveal} durationInFrames={90} fps={FPS} width={1080} height={1920} defaultProps={revealBnDefaults} />
    <Composition id="BoldPunch" component={BoldPunch} durationInFrames={75} fps={FPS} width={W} height={H} defaultProps={punchDefaults} calculateMetadata={calculateBoldPunchMetadata} />
    <Composition id="BoldPunchBangla" component={BoldPunch} durationInFrames={75} fps={FPS} width={1080} height={1920} defaultProps={punchBnDefaults} calculateMetadata={calculateBoldPunchMetadata} />
    <Composition id="KineticStack" component={KineticStack} durationInFrames={120} fps={FPS} width={W} height={H} defaultProps={stackDefaults} />
    <Composition id="KineticStackBangla" component={KineticStack} durationInFrames={120} fps={FPS} width={1080} height={1920} defaultProps={stackBnDefaults} />
    <Composition id="PromoLockup" component={PromoLockup} durationInFrames={300} fps={FPS} width={1080} height={1920} defaultProps={promoDefaults} calculateMetadata={calculatePromoLockupMetadata} />
    <Composition id="PromoLockupWide" component={PromoLockup} durationInFrames={300} fps={FPS} width={W} height={H} defaultProps={promoDefaults} calculateMetadata={calculatePromoLockupMetadata} />
    <Composition id="PromoLockupBrand" component={PromoLockup} durationInFrames={300} fps={FPS} width={1080} height={1920} defaultProps={promoBrandDefaults} calculateMetadata={calculatePromoLockupMetadata} />
    <Composition id="PromoLockupBangla" component={PromoLockup} durationInFrames={300} fps={FPS} width={1080} height={1920} defaultProps={promoBnDefaults} calculateMetadata={calculatePromoLockupMetadata} />
    <Composition id="EditorialWords" component={EditorialWords} durationInFrames={300} fps={FPS} width={1080} height={1920} defaultProps={editorialDefaults} calculateMetadata={calculateEditorialWordsMetadata} />
    <Composition id="EditorialWordsBangla" component={EditorialWords} durationInFrames={300} fps={FPS} width={1080} height={1920} defaultProps={editorialBnDefaults} calculateMetadata={calculateEditorialWordsMetadata} />
    <Composition id="EditorialWordsWide" component={EditorialWords} durationInFrames={300} fps={FPS} width={W} height={H} defaultProps={editorialDefaults} calculateMetadata={calculateEditorialWordsMetadata} />
    <Composition id="PhotoCollage3D" component={PhotoCollage3D} durationInFrames={180} fps={FPS} width={1080} height={1920} defaultProps={collageDefaults} calculateMetadata={calculatePhotoCollage3DMetadata} />
    <Composition id="PhotoCollage3DBangla" component={PhotoCollage3D} durationInFrames={180} fps={FPS} width={1080} height={1920} defaultProps={collageBnDefaults} calculateMetadata={calculatePhotoCollage3DMetadata} />
    <Composition id="PhotoCollage3DWide" component={PhotoCollage3D} durationInFrames={180} fps={FPS} width={W} height={H} defaultProps={collageDefaults} calculateMetadata={calculatePhotoCollage3DMetadata} />
    <Composition id="PhotoCarousel3D" component={PhotoCarousel3D} durationInFrames={240} fps={FPS} width={1080} height={1920} defaultProps={carouselDefaults} calculateMetadata={calculatePhotoCarousel3DMetadata} />
    <Composition id="PhotoCarousel3DBangla" component={PhotoCarousel3D} durationInFrames={240} fps={FPS} width={1080} height={1920} defaultProps={carouselBnDefaults} calculateMetadata={calculatePhotoCarousel3DMetadata} />
    <Composition id="PhotoCarousel3DWide" component={PhotoCarousel3D} durationInFrames={240} fps={FPS} width={W} height={H} defaultProps={carouselDefaults} calculateMetadata={calculatePhotoCarousel3DMetadata} />
    <Composition id="ClipTransitions" component={ClipTransitions} durationInFrames={300} fps={FPS} width={1080} height={1920} defaultProps={transitionsDefaults} calculateMetadata={calculateClipTransitionsMetadata} />
    <Composition id="ClipTransitionsWide" component={ClipTransitions} durationInFrames={300} fps={FPS} width={W} height={H} defaultProps={transitionsDefaults} calculateMetadata={calculateClipTransitionsMetadata} />
    <Composition id="PhotoFan" component={PhotoFan} durationInFrames={180} fps={FPS} width={1080} height={1920} defaultProps={fanDefaults} calculateMetadata={calculatePhotoFanMetadata} />
    <Composition id="PhotoFanBangla" component={PhotoFan} durationInFrames={180} fps={FPS} width={1080} height={1920} defaultProps={fanBnDefaults} calculateMetadata={calculatePhotoFanMetadata} />
    <Composition id="PhotoFanWide" component={PhotoFan} durationInFrames={180} fps={FPS} width={W} height={H} defaultProps={fanDefaults} calculateMetadata={calculatePhotoFanMetadata} />
    <Composition id="ProfileCard" component={ProfileCard} durationInFrames={120} fps={FPS} width={1080} height={1920} defaultProps={profileDefaults} calculateMetadata={secMeta(profileCardSeconds)} />
    <Composition id="ProfileCardBangla" component={ProfileCard} durationInFrames={120} fps={FPS} width={1080} height={1920} defaultProps={profileBnDefaults} calculateMetadata={secMeta(profileCardSeconds)} />
    <Composition id="ProfileCardWide" component={ProfileCard} durationInFrames={120} fps={FPS} width={W} height={H} defaultProps={{ ...profileDefaults, fit: "column" }} calculateMetadata={secMeta(profileCardSeconds)} />
    <Composition id="PixelTitle" component={PixelTitle} durationInFrames={120} fps={FPS} width={1080} height={1920} defaultProps={pixelDefaults} calculateMetadata={secMeta(pixelTitleSeconds)} />
    <Composition id="PixelTitleBangla" component={PixelTitle} durationInFrames={120} fps={FPS} width={1080} height={1920} defaultProps={pixelBnDefaults} calculateMetadata={secMeta(pixelTitleSeconds)} />
    <Composition id="PixelTitleWide" component={PixelTitle} durationInFrames={120} fps={FPS} width={W} height={H} defaultProps={{ ...pixelDefaults, fit: "column" }} calculateMetadata={secMeta(pixelTitleSeconds)} />
    <Composition id="PillBoost" component={PillBoost} durationInFrames={120} fps={FPS} width={1080} height={1920} defaultProps={pillDefaults} calculateMetadata={secMeta(pillBoostSeconds)} />
    <Composition id="PillBoostBangla" component={PillBoost} durationInFrames={120} fps={FPS} width={1080} height={1920} defaultProps={pillBnDefaults} calculateMetadata={secMeta(pillBoostSeconds)} />
    <Composition id="PillBoostWide" component={PillBoost} durationInFrames={120} fps={FPS} width={W} height={H} defaultProps={{ ...pillDefaults, fit: "column" }} calculateMetadata={secMeta(pillBoostSeconds)} />
    <Composition id="PhotoPopCaption" component={PhotoPopCaption} durationInFrames={120} fps={FPS} width={1080} height={1920} defaultProps={popDefaults} calculateMetadata={secMeta(photoPopCaptionSeconds)} />
    <Composition id="PhotoPopCaptionBangla" component={PhotoPopCaption} durationInFrames={120} fps={FPS} width={1080} height={1920} defaultProps={popBnDefaults} calculateMetadata={secMeta(photoPopCaptionSeconds)} />
    <Composition id="PhotoPopCaptionWide" component={PhotoPopCaption} durationInFrames={120} fps={FPS} width={W} height={H} defaultProps={{ ...popDefaults, fit: "column" }} calculateMetadata={secMeta(photoPopCaptionSeconds)} />
    <Composition id="LightningSurge" component={LightningSurge} durationInFrames={45} fps={FPS} width={1080} height={1920} defaultProps={surgeDefaults} calculateMetadata={secMeta(lightningSurgeSeconds)} />
    <Composition id="LightningSurgeBangla" component={LightningSurge} durationInFrames={45} fps={FPS} width={1080} height={1920} defaultProps={surgeBnDefaults} calculateMetadata={secMeta(lightningSurgeSeconds)} />
    <Composition id="LightningSurgeWide" component={LightningSurge} durationInFrames={45} fps={FPS} width={W} height={H} defaultProps={{ ...surgeDefaults, fit: "column" }} calculateMetadata={secMeta(lightningSurgeSeconds)} />
    <Composition id="SocialBadge" component={SocialBadge} durationInFrames={60} fps={FPS} width={1080} height={1920} defaultProps={badgeDefaults} calculateMetadata={secMeta(socialBadgeSeconds)} />
    <Composition id="SocialBadgeBangla" component={SocialBadge} durationInFrames={60} fps={FPS} width={1080} height={1920} defaultProps={badgeBnDefaults} calculateMetadata={secMeta(socialBadgeSeconds)} />
    <Composition id="SocialBadgeWide" component={SocialBadge} durationInFrames={60} fps={FPS} width={W} height={H} defaultProps={badgeDefaults} calculateMetadata={secMeta(socialBadgeSeconds)} />
    <Composition id="PlayerCard" component={PlayerCard} durationInFrames={90} fps={FPS} width={1080} height={1920} defaultProps={cardDefaults} calculateMetadata={secMeta(playerCardSeconds)} />
    <Composition id="PlayerCardBangla" component={PlayerCard} durationInFrames={90} fps={FPS} width={1080} height={1920} defaultProps={cardBnDefaults} calculateMetadata={secMeta(playerCardSeconds)} />
    <Composition id="PlayerCardWide" component={PlayerCard} durationInFrames={90} fps={FPS} width={W} height={H} defaultProps={{ ...cardDefaults, fit: "column" }} calculateMetadata={secMeta(playerCardSeconds)} />
    <Composition id="InviteCard" component={InviteCard} durationInFrames={120} fps={FPS} width={1080} height={1920} defaultProps={inviteDefaults} calculateMetadata={secMeta(inviteCardSeconds)} />
    <Composition id="InviteCardBangla" component={InviteCard} durationInFrames={120} fps={FPS} width={1080} height={1920} defaultProps={inviteBnDefaults} calculateMetadata={secMeta(inviteCardSeconds)} />
    <Composition id="InviteCardWide" component={InviteCard} durationInFrames={120} fps={FPS} width={W} height={H} defaultProps={{ ...inviteDefaults, fit: "column" }} calculateMetadata={secMeta(inviteCardSeconds)} />
    <Composition id="BlurSlideWords" component={BlurSlideWords} durationInFrames={80} fps={FPS} width={W} height={H} defaultProps={blurDefaults} />
    <Composition id="BlurSlideWordsSolid" component={BlurSlideWordsSolid} durationInFrames={80} fps={FPS} width={W} height={H} defaultProps={blurDefaults} />
    <Composition id="PromptBar" component={PromptBar} durationInFrames={120} fps={FPS} width={W} height={H} defaultProps={promptDefaults} />
    <Composition id="GlowTitle" component={GlowTitle} durationInFrames={90} fps={FPS} width={W} height={H} defaultProps={titleDefaults} />
    <Composition id="LetterReveal" component={LetterReveal} durationInFrames={80} fps={FPS} width={W} height={H} defaultProps={letterDefaults} />
    <Composition
      id="EditPlan"
      component={EditPlan}
      durationInFrames={300}
      fps={FPS}
      width={W}
      height={H}
      calculateMetadata={calculateEditPlanMetadata}
      defaultProps={editPlanDefaults}
    />
  </>
);
