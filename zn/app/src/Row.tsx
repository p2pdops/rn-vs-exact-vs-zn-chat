// The message rows, as rn/src/Row.tsx: the same bubbles, sizes and colours.
// Differences from the RN version:
// - me / them is a Spacer before or after the bubble (alignItems is fixed at build time).
// - The bubble is a <Stack> so the time and the tail can sit at absolute positions.
// - The light time on a photo has no text shadow.
import { Column, Image, Row, Spacer, Stack, Text } from "@zeronative/ui"
import { ratios } from "./photos"
import { C } from "./theme"
import { dayLabel, type DayRow, type MsgRow } from "./chat"


const PHOTO_W = 260
const PHOTO_PAD = 3
const IMG_W = PHOTO_W - PHOTO_PAD * 2
const gap = (r: MsgRow) => (r.first ? 8 : 2)
const imgH = (photo: string) => Math.round(Math.min(Math.max(IMG_W / ratios[photo], 160), 340))
const isMe = (r: MsgRow) => r.m.author === "me"
const fmtDur = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`
// Transparent copy of the time at the end of the text: keeps room so the time sits on the last line.
const spacerText = (r: MsgRow) => "  " + r.time + (isMe(r) ? "     " : "")

// The outer row: padding as RN's rowMe / rowThem, and a Spacer that pushes "me" bubbles to the right.
function Line(props: { r: MsgRow; children?: unknown }) {
  return (
    <Row style={{ paddingTop: gap(props.r), paddingStart: isMe(props.r) ? 60 : 16, paddingEnd: isMe(props.r) ? 16 : 60 }}>
      {isMe(props.r) && <Spacer style={{ flex: 1 }} />}
      {/* The tail sits outside the bubble's rounded corner, so it lives in a Stack with no background around it. */}
      <Stack>
        {props.children}
        {props.r.tail && isMe(props.r) && <Image src="asset:images/ui/tail-out.png" style={s.tailMe} />}
        {props.r.tail && !isMe(props.r) && <Image src="asset:images/ui/tail-in.png" style={s.tailThem} />}
      </Stack>
    </Row>
  )
}

export function TextRow({ r }: { r: MsgRow }) {
  return (
    <Line r={r}>
      <Stack
        style={{
          backgroundColor: isMe(r) ? C.out : C.in,
          borderTopStartRadius: 18,
          borderTopEndRadius: 18,
          borderBottomStartRadius: !isMe(r) && r.tail ? 4 : 18,
          borderBottomEndRadius: isMe(r) && r.tail ? 4 : 18,
        }}
      >
        <Text style={s.textPad}>
          {r.m.text}
          <Text style={s.spacer}>{spacerText(r)}</Text>
        </Text>
        <Row style={s.meta}>
          <Text style={s.time}>{r.time}</Text>
          {isMe(r) && <Image src="asset:images/ui/ticks-read.png" style={s.ticks} />}
        </Row>
      </Stack>
    </Line>
  )
}

export function PhotoRow({ r }: { r: MsgRow }) {
  return (
    <Line r={r}>
      <Stack
        style={{
          width: PHOTO_W,
          backgroundColor: isMe(r) ? C.out : C.in,
          borderTopStartRadius: 18,
          borderTopEndRadius: 18,
          borderBottomStartRadius: !isMe(r) && r.tail ? 4 : 18,
          borderBottomEndRadius: isMe(r) && r.tail ? 4 : 18,
        }}
      >
        <Column style={{ padding: PHOTO_PAD }}>
          <Image
            src={"asset:images/photos/" + r.m.photo}
            style={{ width: IMG_W, height: imgH(r.m.photo!), borderRadius: 14 }}
            contentScale="cover"
          />
          {!!r.m.text && (
            <Text style={s.caption}>
              {r.m.text}
              <Text style={s.spacer}>{spacerText(r)}</Text>
            </Text>
          )}
        </Column>
        {r.m.text ? (
          <Row style={s.meta}>
            <Text style={s.time}>{r.time}</Text>
            {isMe(r) && <Image src="asset:images/ui/ticks-read.png" style={s.ticks} />}
          </Row>
        ) : (
          <Row style={s.metaLight}>
            <Text style={s.timeLight}>{r.time}</Text>
            {isMe(r) && <Image src="asset:images/ui/ticks-white.png" style={s.ticks} />}
          </Row>
        )}
      </Stack>
    </Line>
  )
}

export function VoiceRow({ r }: { r: MsgRow }) {
  return (
    <Line r={r}>
      <Stack
        style={{
          width: 250,
          height: 54,
          backgroundColor: isMe(r) ? C.out : C.in,
          borderTopStartRadius: 18,
          borderTopEndRadius: 18,
          borderBottomStartRadius: !isMe(r) && r.tail ? 4 : 18,
          borderBottomEndRadius: isMe(r) && r.tail ? 4 : 18,
        }}
      >
        <Row style={s.voice}>
          <Image src="asset:images/ui/play.png" style={s.play} />
          <Column style={s.wave}>
            <Image src={"asset:images/waves/w" + r.m.id + ".png"} style={s.waveImg} />
            <Text style={s.dur}>{fmtDur(r.m.duration!)}</Text>
          </Column>
        </Row>
        <Row style={s.meta}>
          <Text style={s.time}>{r.time}</Text>
          {isMe(r) && <Image src="asset:images/ui/ticks-read.png" style={s.ticks} />}
        </Row>
      </Stack>
    </Line>
  )
}

export function DayPill({ r }: { r: DayRow }) {
  return (
    <Column style={s.day}>
      <Column style={s.pill}>
        <Text style={s.pillText}>{dayLabel(r.day)}</Text>
      </Column>
    </Column>
  )
}

const s = {
  tailMe: { position: "absolute", bottom: 0, end: -6, width: 10, height: 16 },
  tailThem: { position: "absolute", bottom: 0, start: -6, width: 10, height: 16 },
  ticks: { width: 16, height: 11 },
  play: { width: 20, height: 22 },
  waveImg: { width: 150, height: 24 },
  // Absolute children are placed inside their Stack's padding, so the bubble's padding sits on the text.
  textPad: { fontSize: 17, lineHeight: 22, color: C.text, paddingHorizontal: 11, paddingTop: 6, paddingBottom: 7 },
  spacer: { fontSize: 11, color: "transparent" },
  meta: { position: "absolute", end: 9, bottom: 5, alignItems: "center", gap: 3 },
  metaLight: { position: "absolute", end: 10, bottom: 8, alignItems: "center", gap: 3 },
  time: { fontSize: 11, color: C.meta },
  timeLight: { fontSize: 11, color: "#FFFFFF" },
  caption: { fontSize: 17, lineHeight: 22, color: C.text, paddingHorizontal: 8, paddingTop: 5, paddingBottom: 4 },
  voice: { height: 54, alignItems: "center", paddingStart: 14, gap: 12 },
  wave: { height: 54, paddingTop: 9 },
  dur: { fontSize: 11, color: C.meta, marginTop: 2 },
  day: { height: 40, alignItems: "center", justifyContent: "center" },
  pill: { backgroundColor: "rgba(255,255,255,0.92)", borderRadius: 8, paddingHorizontal: 10, height: 24, justifyContent: "center" },
  pillText: { fontSize: 12.5, fontWeight: 500, color: "#54656F" },
} as const
