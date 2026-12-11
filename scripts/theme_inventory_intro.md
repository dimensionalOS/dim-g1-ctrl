## Views and where their look comes from

Most of G1 Ctrl is dimos-react (`AppProvider`, `Toolbar`, `Panel`, `Button`, `Badge`, `KeyValue`, `Slider`, `Modal`,
`CommandPalette`, `EmptyState`, `AttitudeIndicator`, `Scene3D`, `PointCloud`, `RobotModel`): those read Desktop's
tokens inside the SDK and are not listed below (they move with the SDK). What the app itself sets:

| view | component | its own visual values |
|---|---|---|
| camera | `App` `.cam-wrap` (MJPEG on a canvas) | page/scene background (`app.css`); the picture itself is (c) image |
| top bar | `App` `Toolbar.topbar` chips (link, SDK, MID360, RS, mode, battery, temp, pad, record, E-STOP) | dimos-react badges/buttons; `.estop`, chip layout in `app.css` |
| telemetry panels | `App` `.left-col` (Speed, Robot, Attitude, Health) | dimos-react `Panel glass` |
| pose | `Skeleton` (`skeleton.ts`) in `Scene3D` | segments `--muted-fg`, joints `--primary` (three.js, via `cssColor`) |
| MID360 | `PointCloud colorMode="height"` + `RobotModel` | (c) the height colormap is data color, chosen by dimos-react |
| drive pad | `App` `.drive`, `.dpad` | `app.css` |
| dock | `App` `Toolbar.dock` | dimos-react buttons (tone by command) |
| overheat | `OverheatWarning`, `MotorHeat` (`Operator.tsx`) | `app.css` `.overheat*`, `.motor-heat*` |
| confirm, palette | dimos-react `Modal`, `CommandPalette` | none |
| not on a robot | `OffRobot.tsx` | dimos-react `AppShell`, `Card`, `Stepper`, `CodeBlock` |
