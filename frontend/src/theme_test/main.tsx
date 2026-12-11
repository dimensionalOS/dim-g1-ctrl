// The theme-test page (theme-test.html): the real App in fixed states, one section each, for screenshots in every
// skin. ?section=<name> shows one full-window section; without it every section is stacked (each in its own frame).
// the stand-ins (clock, network) are installed before any app module runs: the app's modules are imported below,
// dynamically, after stubs.ts has run
import {
    clickAll,
    element,
    frame,
    markOverviewReady,
    markReady,
    mjpegResponse,
    NOW,
    resetStorage,
    setRoutes,
    setSocketMessages,
} from "./stubs.ts"
import "../app.css"
import type { CommandInfo, RobotState } from "../types.ts"

const joints = [
    // legs: hips, knees, ankles a little bent (standing); waist; arms slightly out (29 revolute joints, motor order)
    -0.25,
    0.05,
    0,
    0.55,
    -0.3,
    0,
    -0.25,
    -0.05,
    0,
    0.55,
    -0.3,
    0,
    0,
    0,
    0.05,
    0.2,
    0.25,
    0,
    0.9,
    0,
    0,
    0,
    0.2,
    -0.25,
    0,
    0.9,
    0,
    0,
    0,
]

const STATE: RobotState = {
    link: { kind: "helper", ready: true, note: null, onboard: true, remote: false, iface: "eth0" },
    devices: {
        unitree: true,
        lidar: true,
        camera: true,
        lidarClaimed: true,
        cameraClaimed: true,
        cameraPort: 8190,
        cameraQuality: 80,
        cameraMaxFps: 30,
    },
    mode: "walk",
    modeBlurb: "Walking: drive with WASD or the pad",
    drivable: true,
    loco: { fsm: 801, balance: 1, motionMode: "walk", sequenceRunning: false, ageMs: 40 },
    sequence: null,
    battery: { percent: 72, remaining: "1 h 10 min" },
    attitude: { roll: 0.02, pitch: -0.04, yaw: 0.6 },
    hottestMotor: { celsius: 62, index: 3, name: "left_knee" },
    fsmMachine: 801,
    jointPositions: joints,
    telemetryAgeMs: 20,
    lidar: { points: 6000, nearest: 1.4, ageMs: 80 },
    overheat: null,
    record: {
        active: true,
        file: "g1_2026-11-20_14-58-12.db",
        path: "/data/recordings/g1_2026-11-20_14-58-12.db",
        startedAt: NOW - 125_000,
        seconds: 125,
        bytes: 214_000_000,
        messages: 18_400,
        lidarSilentS: null,
    },
    settings: { linearSpeed: 0.6, turnSpeed: 1.5, robotIp: "192.168.123.164" },
}

const command = (id: string, label: string, extra: Partial<CommandInfo> = {}): CommandInfo => ({
    id,
    label,
    blocked: null,
    title: label,
    active: false,
    ...extra,
})
const COMMANDS: CommandInfo[] = [
    command("damp", "Damp", {
        tone: "bad",
        danger: "red",
        warn: "The motors go limp: <b>the robot drops</b> unless it is on its gantry.",
    }),
    command("stand", "Stand", { mode: "stand", active: false }),
    command("walk", "Walk", { mode: "walk", tone: "good", active: true }),
    command("primitive_walk", "Primitive walk", { mode: "primitive_walk" }),
    command("squat", "Squat", { danger: "amber", warn: "The robot sits down on its own balance." }),
    command("wave", "Wave", { seq: true }),
    command("zero_torque", "Zero torque", { advanced: true, danger: "red", blocked: "needs the robot on its gantry" }),
]

/** a room's walls, floor and two boxes as lidar points (x, y, z), from a fixed generator */
function room(): number[] {
    let seed = 7
    const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
    const points: number[] = []
    for (let i = 0; i < 1600; i++) {
        const t = random() * 4
        const side = Math.floor(t)
        const u = (t - side) * 2 - 1
        const z = random() * 2.4 - 0.75
        const [x, y] = side === 0
            ? [3, u * 2.5]
            : side === 1
            ? [-3, u * 2.5]
            : side === 2
            ? [u * 3, 2.5]
            : [u * 3, -2.5]
        points.push(x, y, z)
    }
    for (let i = 0; i < 2600; i++) {
        points.push(random() * 6 - 3, random() * 5 - 2.5, -0.75)
    }
    for (const [cx, cy, w, h] of [[1.6, 1.1, 0.6, 0.8], [-1.8, -1.2, 0.9, 0.5]]) {
        for (let i = 0; i < 700; i++) {
            const face = Math.floor(random() * 3)
            const a = random() - 0.5
            const b = random()
            points.push(
                cx + (face === 0 ? -w / 2 : a * w),
                cy + (face === 1 ? -w / 2 : (face === 0 ? a : random() - 0.5) * w),
                -0.75 + (face === 2 ? h : b * h),
            )
        }
    }
    return points.map((v) => Math.round(v * 1000) / 1000)
}

type Section = {
    title: string
    state: RobotState
    commands?: CommandInfo[]
    platform?: { jetson: boolean }
    clicks?: string[]
    keys?: string[]
    lidar?: boolean
}

const lidarClaimedOff = { ...STATE.devices, lidarClaimed: false, lidar: null, cameraClaimed: false, camera: null }

/** folds Speed, Robot, Attitude and Health, so the left column's pose and lidar views are in sight; on a phone (the
 * column is a drawer there) opens it first */
const FOLD_TELEMETRY = [
    ...(matchMedia("(max-width: 820px)").matches ? ['[data-ui="top.panels"]'] : []),
    ...[1, 2, 3, 4].map((n) => `.left-col > :nth-child(${n}) .dr-panel-toggle`),
]

export const SECTIONS: Record<string, Section> = {
    operator: { title: "Operator: camera, telemetry panels, pose, lidar, drive pad, dock", state: STATE, lidar: true },
    "panels-open": {
        title: "Telemetry panels opened (the phone's drawer)",
        state: STATE,
        lidar: true,
        clicks: ['[data-ui="top.panels"]'],
    },
    views: {
        title: "Pose (skeleton) and MID360 (point cloud) views",
        state: STATE,
        lidar: true,
        clicks: FOLD_TELEMETRY,
    },
    "lidar-big": {
        title: "MID360 view expanded",
        state: STATE,
        lidar: true,
        clicks: [...FOLD_TELEMETRY, '[data-ui="lidar.expand"]'],
    },
    "pose-big": {
        title: "Pose view expanded",
        state: STATE,
        lidar: true,
        clicks: [...FOLD_TELEMETRY, '[data-ui="pose.expand"]'],
    },
    palette: { title: "Command palette (/)", state: STATE, lidar: true, keys: ["Slash"] },
    confirm: { title: "Confirm a dangerous command", state: STATE, lidar: true, clicks: ['[data-ui="dock.damp"]'] },
    overheat: {
        title: "Overheat warning",
        state: {
            ...STATE,
            overheat: { celsius: 81, joint: "right_knee", at: NOW - 4000, limit: 80 },
            hottestMotor: { celsius: 81, index: 9, name: "right_knee" },
            battery: { percent: 4, remaining: "3 min" },
        },
        lidar: true,
    },
    "helper-down": {
        title: "Helper down, devices released",
        state: {
            ...STATE,
            link: {
                ...STATE.link,
                ready: false,
                note: "the helper exited: unitree_sdk2 can't open eth0 (permission denied)",
            },
            devices: lidarClaimedOff,
            mode: null,
            loco: null,
            battery: null,
            attitude: null,
            hottestMotor: null,
            jointPositions: null,
            lidar: null,
            record: { active: false },
        },
        commands: COMMANDS.map((c) => ({ ...c, blocked: "needs the helper", active: false })),
    },
    "camera-off": {
        title: "Camera and lidar released, simulator",
        state: {
            ...STATE,
            link: { ...STATE.link, kind: "simulator" },
            devices: lidarClaimedOff,
            record: { active: false },
        },
    },
    "off-robot": {
        title: "Not on a robot",
        state: { ...STATE, link: { ...STATE.link, kind: null, ready: false, onboard: false } },
        platform: { jetson: false },
    },
}

const params = new URLSearchParams(location.search)
const name = params.get("section")

if (name && SECTIONS[name]) {
    const section = SECTIONS[name]
    resetStorage({})
    setRoutes({
        "api/platform": section.platform ?? { jetson: true },
        "api/state": section.state,
        "api/commands": { commands: section.commands ?? COMMANDS },
        "api/camera/stream": () => mjpegResponse(),
        "/gateways/desktop/info/apps": [], // dimos-yaml-check: ignore (a stub route for the theme-test page)
        "POST /gateways/desktop/ui/notifications": { id: "n1" },
    })
    setSocketMessages({
        "api/events/ws": section.lidar ? [{ type: "lidar", points: 6000, nearest: 1.4, cloud: room() }] : [],
    })
    const [{ createRoot }, { AppProvider }, { App }, { Gate }] = await Promise.all([
        import("react-dom/client"),
        import("dimos-react"),
        import("../App.tsx"),
        import("../OffRobot.tsx"),
    ])
    createRoot(document.getElementById("root")!).render(
        <AppProvider url={false} toastPosition="bottom">
            <Gate>
                <App />
            </Gate>
        </AppProvider>,
    )
    void (async () => {
        await clickAll(section.clicks ?? [])
        if (section.keys?.length) {
            await element(".topbar")
            await frame()
            for (const code of section.keys) {
                document.body.dispatchEvent(
                    new KeyboardEvent("keydown", { code, key: code === "Slash" ? "/" : code, bubbles: true }),
                )
            }
        }
        // drawn: the camera's first frame (when the camera is claimed and up), the lidar cloud, then the 3D views' next paint
        const camera = section.platform?.jetson !== false && section.state.devices.camera === true &&
            section.state.devices.cameraClaimed
        await markReady(() =>
            (!camera || !!document.querySelector(".cam-wrap.live")) &&
            (!section.lidar || document.body.innerText.includes("6k pts"))
        )
    })()
} else {
    // every section, each in its own frame (the App fills its window)
    const skin = params.get("skin")
    const root = document.getElementById("root")!
    for (const el of [document.documentElement, document.body]) {
        el.style.overflow = "auto"
        el.style.height = "auto"
    }
    root.innerHTML = Object.entries(SECTIONS).map(([id, s]) =>
        `<section class="tt-section"><h2 style="box-sizing:border-box;width:100vw;padding:16px;margin:0;white-space:normal;overflow-wrap:anywhere;font:600 12px var(--dimos-desktop--font--body);text-transform:uppercase;letter-spacing:.1em;color:var(--dimos-desktop--primary--fg--muted)">${s.title} · <code>${id}</code></h2>` +
        `<iframe loading="lazy" title="${id}" src="?section=${id}${
            skin ? `&skin=${skin}` : ""
        }" style="display:block;width:100%;height:900px;border:0;border-top:1px solid var(--dimos-desktop--line--normal)"></iframe></section>`
    ).join("")
    markOverviewReady()
}
