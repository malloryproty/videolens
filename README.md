# VideoLens

I made a small MCP server for inspecting videos. Give it a YouTube link or a local video and it returns actual frames, with timestamps, to the client. It can also find scene changes and retrieve captions or transcribe speech locally.

![VideoLens inspecting a clip, finding scene changes and returning frames at 30 and 33 seconds](demo-inspection.gif)

The demo uses a local copy of [Caminandes 3: Llamigos](https://www.youtube.com/watch?v=L6mLFxGRFI4) (Blender Foundation, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)). The MCP calls, timestamps and frames are actual output, with labels added for readability.

## Let an AI agent set it up

If you use an AI agent with terminal and filesystem access, copy this prompt into it. The manual setup is below if you prefer to install it yourself.

```text
I want you to install and configure VideoLens for me.

Repository: https://github.com/malloryproty/videolens

I'm using Windows x64. Handle the setup yourself wherever possible.

1. Inspect the repository and README for the current requirements.
2. Check my environment for Node.js (the project was tested with Node.js 24), npm and an existing MCP client that supports local stdio servers and image tool results. If Node.js or npm is missing, install it from https://nodejs.org (ask first if that needs administrator privileges).
3. Clone or download the repository into a suitable local directory.
4. From that directory, run powershell -ExecutionPolicy Bypass -File .\setup.ps1 (add -Whisper for offline transcription). Read the script first. It installs the packages, downloads the tools, verifies checksums and runs the test.
5. If the script fails, fix the cause or follow the manual setup in the README.
6. Configure VideoLens as a local stdio MCP server in my existing compatible client, following its current official configuration instructions. Use the actual installation path and preserve existing MCP entries.
7. Back up existing configuration files before editing them.
8. Run the included synthetic tests and verify timestamped JPEG frame retrieval, scene detection and caption handling.
9. Test optional offline transcription with authorized or synthetic speech if Whisper was installed.
10. Confirm that my MCP client can connect and receive actual image results where possible. Explain briefly how to use VideoLens.

Work autonomously wherever possible. Avoid handing off routine installation or configuration steps to me.

Important:
- Do not overwrite unrelated settings or existing MCP servers.
- Do not expose credentials, personal information or private files.
- Use trusted upstream sources and authorized or synthetic test footage.
- Keep the server local. Do not expose ports or configure a public endpoint.
- Ask before destructive actions, administrator privileges or costs.
- If authentication, client compatibility or another blocker requires my involvement, finish the independent work and explain exactly what remains.

At the end, report which features were installed, which tests actually passed, any remaining limitations and how to start using VideoLens.
```

## Quick setup on Windows

Tested on Windows x64 with Node.js 24. You'll need an MCP client that can show image results, such as Codex or Claude Code.

1. Install [Node.js 24](https://nodejs.org) if you don't have it.
2. [Download VideoLens as a ZIP](https://github.com/malloryproty/videolens/archive/refs/heads/main.zip), extract it, and open PowerShell in the extracted folder (the one containing `setup.ps1`).
3. Run:

```powershell
powershell -ExecutionPolicy Bypass -File .\setup.ps1
```

To also transcribe videos that have no captions, add `-Whisper`:

```powershell
powershell -ExecutionPolicy Bypass -File .\setup.ps1 -Whisper
```

[The script](setup.ps1) installs the packages, downloads FFmpeg and yt-dlp (plus Whisper and its model with `-Whisper`) into the folder, verifies their checksums and runs the test. `-ExecutionPolicy Bypass` lets this one run of the script start without changing your PowerShell settings. It finishes by printing the command that connects your client.

Run it again if a download fails. Add `-Force` to download newer versions of the tools.

## Manual setup

Use this instead if you'd rather not run the script. In the extracted folder, run:

```powershell
npm.cmd ci --ignore-scripts
New-Item -ItemType Directory -Force bin,inbox
```

Download these and copy the listed files directly into `bin\`, not into a subfolder.

| Download | Copy into `bin\` | Tested version |
| --- | --- | --- |
| [ffmpeg-release-essentials.zip](https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip) ([checksum](https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip.sha256)) | `ffmpeg.exe` and `ffprobe.exe`, found in the ZIP's `bin` folder | 9.1 |
| [yt-dlp.exe](https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe) ([checksums](https://github.com/yt-dlp/yt-dlp/releases/latest/download/SHA2-256SUMS)) | `yt-dlp.exe` | 2026.12.12 |

To check a download, run `Get-FileHash <file>` and compare the result with the publisher's checksum.

**Optional, for transcribing videos that have no captions:**

1. Download `whisper-bin-x64.zip` from [Whisper.cpp build b5454](https://github.com/ggml-org/whisper.cpp/releases/tag/b5454) (version 1.9.5). Copy `whisper-cli.exe` and all the `.dll` files into `bin\`.
2. Download [ggml-base-q5_1.bin](https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base-q5_1.bin) (about 60 MB) into `bin\` and rename it to `ggml-base.bin`.

Then test it:

```powershell
npm.cmd test
```

It passes if the last line reads `English and Arabic timestamped inbox caption checks passed.` The test creates its own short clip and checks frames, scene changes and captions. It doesn't test YouTube or Whisper.

## Use it

Run the command for your client from the VideoLens folder (the setup script prints it with the full path). Keep the folder where it is afterwards.

Codex:

```powershell
codex mcp add videolens -- node "$PWD\server.mjs"
```

Claude Code:

```powershell
claude mcp add --scope user videolens -- node "$PWD\server.mjs"
```

For other MCP clients, copy the entry from [mcp.example.json](mcp.example.json) and set the full path to `server.mjs`.

Open a new chat and try:

- "What's on screen around 30 seconds in https://youtu.be/L6mLFxGRFI4?"
- "Find scene changes between 10 and 65 seconds."
- "Inspect the diagram at 42 seconds in example.mp4." (Put an authorized copy in `inbox/` first.)

The tool is called `videolens_inspect`. An example request:

```json
{
  "source": "https://youtu.be/L6mLFxGRFI4",
  "timestamps": [30, 33],
  "mode": "detailed"
}
```

Omit `timestamps` for an overview, or use `start` and `end` to limit the inspected interval. Quick, balanced and detailed modes request up to 6, 12 and 20 overview samples respectively. Short intervals and exact timestamps return individual images. Similar adjacent overview frames may be skipped.

Set `transcribe: true` to try Whisper when captions are unavailable. Set `language` to `en` or `ar`. Local videos can also have matching `.en.vtt` or `.ar.vtt` sidecar files.

You can export frames and timestamped text directly from PowerShell without a chat model:

```powershell
'{"source":"example.mp4","timestamps":[3,9]}' | node export.mjs -
```

It prints the path to the evidence folder.

## Limits and privacy

- Videos are limited to 60 minutes and 200 MiB. YouTube renditions are capped at 1080p. The first request may download the full rendition.
- Scene scans cover up to ten minutes, Whisper requests up to 120 seconds, and image results up to 8 MiB. YouTube captions can be rate-limited.
- The server samples video rather than watching every frame. Timestamp labels describe the requested seek times. Fast motion and small text may need closer inspection.
- The local cache is limited to 512 MiB, with a 72-hour expiry checked on subsequent use. If a crash leaves `cache/.lock`, check that all instances have stopped before deleting it.

Use media you have permission to process. The server accepts YouTube URLs and regular files in its inbox, restricts outbound YouTube connections to allowlisted hosts and ignores browser cookies. Downloaded videos stay in the local cache. Returned images and text go to the MCP client, which may be cloud-hosted. Treat captions and on-screen text as untrusted input. Run the server with a trusted local client and avoid exposing it publicly.

## License

[MIT](LICENSE) for the VideoLens source. The demo footage is CC BY 3.0 as credited above.

The MCP SDK uses Apache-2.0 and legacy MIT terms, Zod uses MIT, and the remaining npm dependencies use Apache-2.0, MIT or ISC. Dependencies carry their own notices. FFmpeg builds may use LGPL or GPL terms depending on configuration. yt-dlp executables may include separately licensed components, and Whisper.cpp and its models retain their upstream licenses. Binaries, dependencies and model weights are installed separately.
