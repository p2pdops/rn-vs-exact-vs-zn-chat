// The chat screen, as rn/App.tsx: header, the message list, the composer, one incoming message every second.
// Same data and the same window over it (chat.ts is rn/src/chat.ts, unchanged): the list holds 200 to 600 rows,
// so an arrival or a page load never touches the whole history.
// The list is `inverted` (newest row first in data, drawn at the bottom), so the window is reversed for it.
import { computed, insets, listController, signal } from "@zeronative/core"
import { Image, List, Pressable, Row, Column, StatusBar, Text, TextField } from "@zeronative/ui"
import { ALL, atLive, followArrival, initialWin, pageDown, pageUp, pushNow, randomIncoming, type MsgRow, type Row as ChatRowT, type Win } from "./chat"
import { DayPill, PhotoRow, TextRow, VoiceRow } from "./Row"
import { C } from "./theme"
import Back from "./icons/back.svg"
import Video from "./icons/video.svg"
import Phone from "./icons/phone.svg"
import Plus from "./icons/plus.svg"
import Sticker from "./icons/sticker.svg"
import Camera from "./icons/camera.svg"
import Mic from "./icons/mic.svg"
import Send from "./icons/send.svg"

// How close to the newest message (dp from the bottom) still counts as "at the end".
const NEAR_END = 200
// How close to the bottom of a detached window (dp) loads the next newer page.
const PAGE_DOWN_AT = 1500

export function ChatScreen() {
  const ctrl = listController()
  const win = signal<Win>(initialWin())
  // Bounded slice of ALL, newest first for the inverted list: an arrival costs O(window), never O(history).
  const data = computed(() => {
    const w = win()
    return ALL.slice(w.lo, w.hi).reverse()
  })
  let nearEnd = true
  const text = signal("")

  setInterval(() => {
    const prevLen = ALL.length
    pushNow("them", randomIncoming())
    win.set(followArrival(win(), prevLen, nearEnd)) // same object -> no list work
  }, 1000)

  const send = () => {
    const t = text().trim()
    text.set("")
    if (!t) return
    const prevLen = ALL.length
    pushNow("me", t)
    const w = win()
    win.set(w.hi === prevLen ? followArrival(w, prevLen, true) : initialWin())
    requestAnimationFrame(() => ctrl.scrollToOffset({ offset: 0, animated: true }))
  }

  // Inverted: offset 0 is the newest message; onEndReached fires near the oldest row of the window.
  // onScroll pages both ways too, so paging goes on once the window is full (600 rows after every page).
  const onScroll = (e: { nativeEvent: { contentOffset: { y: number }; contentSize: { height: number }; layoutMeasurement: { height: number } } }) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent
    const y = contentOffset.y
    nearEnd = y < NEAR_END
    if (y < PAGE_DOWN_AT && !atLive(win())) win.set(pageDown(win()))
    else if (contentSize.height - y - layoutMeasurement.height < PAGE_DOWN_AT) win.set(pageUp(win()))
  }

  return (
    <Column style={s.screen}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bar} />
      <Column style={[s.header, { paddingTop: insets().top }]}>
        <Row style={s.headerRow}>
          <Back size={22} />
          <Text style={s.unread}>12</Text>
          <Image src="asset:images/photos/photo_12.jpg" style={s.avatar} contentScale="cover" />
          <Column style={s.headerTitle}>
            <Text style={s.name} numberOfLines={1}>Camille</Text>
            <Text style={s.status}>en ligne</Text>
          </Column>
          <Video size={24} />
          <Column style={{ width: 22 }} />
          <Phone size={21} />
        </Row>
      </Column>
      <List
        inverted
        controller={ctrl}
        style={s.list}
        data={data()}
        key={(r: ChatRowT) => r.key}
        row={(r: ChatRowT) =>
          r.kind === "day" ? (
            <DayPill r={r} />
          ) : (r as MsgRow).m.type === "voice" ? (
            <VoiceRow r={r as MsgRow} />
          ) : (r as MsgRow).m.type === "photo" ? (
            <PhotoRow r={r as MsgRow} />
          ) : (
            <TextRow r={r as MsgRow} />
          )
        }
        onEndReached={() => win.set(pageUp(win()))}
        onScroll={onScroll}
        scrollEventThrottle={100}
        keyboardDismissMode="interactive"
      />
      <Row style={[s.composer, { paddingBottom: Math.max(insets().bottom, 8) }]}>
        <Plus size={22} />
        <Row style={s.inputWrap}>
          <TextField style={s.input} value={text()} onChangeText={(t) => text.set(t)} multiline placeholder="" />
          <Sticker size={20} />
        </Row>
        {text().length > 0 ? (
          <Pressable onPress={send} style={s.send} hitSlop={8} accessibilityLabel="Envoyer">
            <Send size={16} />
          </Pressable>
        ) : (
          <Row style={s.icons}>
            <Camera size={22} />
            <Mic size={22} />
          </Row>
        )}
      </Row>
    </Column>
  )
}

const s = {
  screen: { flex: 1, backgroundColor: C.wallpaper },
  list: { flex: 1, backgroundColor: C.wallpaper, paddingBottom: 8 },
  header: { backgroundColor: C.bar, borderBottomWidth: 0.4, borderColor: "#C6C6C8" },
  headerRow: { height: 52, alignItems: "center", paddingHorizontal: 10 },
  unread: { fontSize: 17, marginStart: 2, marginEnd: 8 },
  avatar: { width: 36, height: 36, borderRadius: 18 },
  headerTitle: { flex: 1, marginStart: 10 },
  name: { fontSize: 17, fontWeight: 600, color: "#000" },
  status: { fontSize: 12.5, color: "#8E8E93", marginTop: 1 },
  composer: { alignItems: "center", gap: 12, paddingHorizontal: 10, paddingTop: 7, backgroundColor: C.bar, borderTopWidth: 0.4, borderColor: "#C6C6C8" },
  inputWrap: { flex: 1, alignItems: "flex-end", minHeight: 36, borderRadius: 18, backgroundColor: "#FFF", borderWidth: 0.4, borderColor: "#C6C6C8", paddingStart: 12, paddingEnd: 6, paddingBottom: 4 },
  input: { flex: 1, fontSize: 17, maxHeight: 120, paddingTop: 7, paddingBottom: 3 },
  icons: { alignItems: "center", gap: 12 },
  send: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.green, alignItems: "center", justifyContent: "center", marginBottom: 2 },
} as const
