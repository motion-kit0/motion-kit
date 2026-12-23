import React from "react";
import { AbsoluteFill, CalculateMetadataFunction, OffthreadVideo, Sequence, staticFile, useVideoConfig } from "remotion";
import { BlurSlideWords } from "./animations/BlurSlideWords";
import { BlurSlideWordsSolid } from "./animations/BlurSlideWordsSolid";
import { GlowTitle } from "./animations/GlowTitle";
import { LetterReveal } from "./animations/LetterReveal";
import { PromptBar } from "./animations/PromptBar";
import { TextGarden } from "./animations/TextGarden";
import { WordByWord, wordByWordSeconds } from "./animations/WordByWord";
import { GradientTitle } from "./animations/GradientTitle";
import { NeonSign } from "./animations/NeonSign";
import { TextReveal } from "./animations/TextReveal";
import { BoldPunch, boldPunchSeconds } from "./animations/BoldPunch";
import { KineticStack } from "./animations/KineticStack";
import { PromoLockup, promoLockupSeconds } from "./animations/PromoLockup";
import { EditorialWords, editorialWordsSeconds } from "./animations/EditorialWords";
import { PhotoCollage3D, photoCollage3DSeconds } from "./animations/PhotoCollage3D";
import { PhotoCarousel3D, photoCarousel3DSeconds } from "./animations/PhotoCarousel3D";
import { PhotoFan, photoFanSeconds } from "./animations/PhotoFan";
import { ProfileCard, profileCardSeconds } from "./animations/ProfileCard";
import { PixelTitle, pixelTitleSeconds } from "./animations/PixelTitle";
import { PillBoost, pillBoostSeconds } from "./animations/PillBoost";
import { PhotoPopCaption, photoPopCaptionSeconds } from "./animations/PhotoPopCaption";
import { LightningSurge, lightningSurgeSeconds } from "./animations/LightningSurge";
import { SocialBadge, socialBadgeSeconds } from "./animations/SocialBadge";
import { PlayerCard, playerCardSeconds } from "./animations/PlayerCard";
import { InviteCard, inviteCardSeconds } from "./animations/InviteCard";
import { ClipTransitions, clipTransitionsSeconds } from "./animations/ClipTransitions";

const ANIMATIONS = { BlurSlideWords, BlurSlideWordsSolid, PromptBar, GlowTitle, LetterReveal, TextGarden, WordByWord, GradientTitle, NeonSign, TextReveal, BoldPunch, KineticStack, PromoLockup, EditorialWords, PhotoCollage3D, PhotoCarousel3D, PhotoFan, ClipTransitions, ProfileCard, PixelTitle, PillBoost, PhotoPopCaption, LightningSurge, SocialBadge, PlayerCard, InviteCard } as const;
export type AnimationName = keyof typeof ANIMATIONS;

// These lay themselves out for any output size, so they skip the 1920x1080 stage.
const RESPONSIVE = new Set<AnimationName>(["TextGarden", "WordByWord", "GradientTitle", "NeonSign", "TextReveal", "BoldPunch", "KineticStack", "PromoLockup", "EditorialWords", "PhotoCollage3D", "PhotoCarousel3D", "PhotoFan", "ClipTransitions", "ProfileCard", "PixelTitle", "PillBoost", "PhotoPopCaption", "LightningSurge", "SocialBadge", "PlayerCard", "InviteCard"]);

// Default length (seconds) of each animation when an item gives no duration.
const DEFAULT_SECONDS: Record<AnimationName, number> = {
  BlurSlideWords: 80 / 30,
  BlurSlideWordsSolid: 80 / 30,
  PromptBar: 120 / 30,
  GlowTitle: 90 / 30,
  LetterReveal: 80 / 30,
  TextGarden: 5,
  WordByWord: 0, // worked out from its text
  GradientTitle: 3.5,
  NeonSign: 4,
  TextReveal: 3,
  BoldPunch: 0, // worked out from its words
  KineticStack: 4,
  PromoLockup: 0, // worked out from its scenes
  EditorialWords: 0, // worked out from its scenes
  PhotoCollage3D: 6,
  PhotoCarousel3D: 8,
  PhotoFan: 0, // at least long enough for every tile to land
  ClipTransitions: 0, // worked out from its clips
  ProfileCard: 0,
  PixelTitle: 0,
  PillBoost: 0,
  PhotoPopCaption: 0,
  LightningSurge: 0,
  SocialBadge: 0,
  PlayerCard: 0,
  InviteCard: 0,
};

const lengthOf = (item: EditPlanItem) => {
  if (item.duration) return item.duration;
  if (item.animation === "WordByWord") return wordByWordSeconds(item.props);
  if (item.animation === "BoldPunch") return boldPunchSeconds(item.props);
  if (item.animation === "PromoLockup") return promoLockupSeconds(item.props);
  if (item.animation === "EditorialWords") return editorialWordsSeconds(item.props);
  if (item.animation === "PhotoCollage3D") return photoCollage3DSeconds(item.props);
  if (item.animation === "PhotoCarousel3D") return photoCarousel3DSeconds(item.props);
  if (item.animation === "PhotoFan") return photoFanSeconds(item.props);
  if (item.animation === "ClipTransitions") return clipTransitionsSeconds(item.props);
  if (item.animation === "ProfileCard") return profileCardSeconds(item.props);
  if (item.animation === "PixelTitle") return pixelTitleSeconds(item.props);
  if (item.animation === "PillBoost") return pillBoostSeconds(item.props);
  if (item.animation === "PhotoPopCaption") return photoPopCaptionSeconds(item.props);
  if (item.animation === "LightningSurge") return lightningSurgeSeconds(item.props);
  if (item.animation === "SocialBadge") return socialBadgeSeconds(item.props);
  if (item.animation === "PlayerCard") return playerCardSeconds(item.props);
  if (item.animation === "InviteCard") return inviteCardSeconds(item.props);
  return DEFAULT_SECONDS[item.animation];
};

export type EditPlanItem = {
  animation: AnimationName;
  start: number; // seconds from the start of the video
  duration?: number; // seconds
  props: Record<string, unknown>;
};

export type EditPlanProps = {
  video?: string; // file name inside public/, or an https URL; omit for animations on their own background
  duration: number; // total length in seconds (use ffprobe on the video)
  width?: number;
  height?: number;
  fps?: number;
  items: EditPlanItem[];
};

export const calculateEditPlanMetadata: CalculateMetadataFunction<EditPlanProps> = ({ props }) => {
  const fps = props.fps ?? 30;
  return {
    fps,
    width: props.width ?? 1920,
    height: props.height ?? 1080,
    durationInFrames: Math.max(1, Math.round(props.duration * fps)),
  };
};

// The animations are designed on a 1920x1080 stage; scale that stage to fit any output size.
const Stage: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { width, height } = useVideoConfig();
  const scale = Math.min(width / 1920, height / 1080);
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
      <div style={{ width: 1920, height: 1080, position: "relative", transform: `scale(${scale})`, flexShrink: 0 }}>{children}</div>
    </AbsoluteFill>
  );
};

// Places motion-kit animations on top of a video at given times.
export const EditPlan: React.FC<EditPlanProps> = ({ video, items, fps: fpsProp }) => {
  const fps = fpsProp ?? 30;
  const hasVideo = Boolean(video);
  return (
    <AbsoluteFill style={{ backgroundColor: hasVideo ? "black" : undefined }}>
      {video && <OffthreadVideo src={video.startsWith("http") ? video : staticFile(video)} />}
      {items.map((item, i) => {
        const Anim = ANIMATIONS[item.animation] as React.FC<any>;
        if (!Anim) throw new Error(`Unknown animation "${item.animation}". Use one of: ${Object.keys(ANIMATIONS).join(", ")}`);
        const seconds = lengthOf(item);
        return (
          <Sequence key={i} from={Math.round(item.start * fps)} durationInFrames={Math.round(seconds * fps)} name={item.animation}>
            {RESPONSIVE.has(item.animation) ? (
              <Anim {...item.props} transparent={hasVideo ? true : item.props.transparent} />
            ) : (
              <Stage>
                <Anim {...item.props} transparent={hasVideo ? true : item.props.transparent} />
              </Stage>
            )}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
