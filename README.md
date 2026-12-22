# VideoLens

I made this small MCP server to give chat models a way to inspect what's actually on screen in a video. It uses FFmpeg for frames and scene changes, yt-dlp for YouTube, and optionally Whisper.cpp for speech. The model receives real JPEGs with timestamps and relevant caption excerpts.

![VideoLens inspecting a clip, finding scene changes and returning frames at 30 and 33 seconds](demo-inspection.gif)

The demo uses actual MCP calls and returned frames from a local copy of [Caminandes 3: Llamigos](https://www.youtube.com/watch?v=L6mLFxGRFI4) (Blender Foundation, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)). On-screen labels and the timeline were added for readability.

It can inspect YouTube videos and Shorts or files you've placed in a local inbox, return individual frames at precise times, produce a contact sheet, and reuse the same cached video for follow-up questions. I tested the local server with synthetic footage and English speech.

## Setup on Windows

You'll need Node.js 24, Windows x64, and an MCP client that can accept image tool results. Tested with FFmpeg 9.1, yt-dlp 2026.12.12 and Whisper.cpp 1.9.5 (optional).

1. Download or clone this repository, then open PowerShell in its directory.
2. Run the following commands.

   ```powershell
   npm.cmd ci --ignore-scripts
   New-Item -ItemType Directory -Force bin,inbox
   ```

3. Download [yt-dlp.exe](https://github.com/yt-dlp/yt-dlp/releases/latest) and place it in `bin/`. Download the Windows essentials build from [FFmpeg's linked Gyan builds](https://www.gyan.dev/ffmpeg/builds/) and put `ffmpeg.exe` and `ffprobe.exe` in `bin/`. Verify publisher checksums and keep these independently installed binaries current.
4. Optional offline speech: download the Windows x64 CPU [Whisper.cpp release](https://github.com/ggml-org/whisper.cpp/releases), put `whisper-cli.exe` and its accompanying DLLs in `bin/`, and download the multilingual `ggml-base-q5_1.bin` from the [official model collection](https://huggingface.co/ggerganov/whisper.cpp). Save it as `bin/ggml-base.bin`.

Run `npm.cmd test` for a synthetic video test. This does not contact a model or download YouTube content. The test uses the Windows Arial font.

## Connect an MCP client

Use [mcp.example.json](mcp.example.json) as a starting point, replacing the path with your own installation. For Codex, for example:

```powershell
codex mcp add videolens -- node C:/path/to/videolens/server.mjs
```

Start a new chat. Try asking what is displayed at 30 seconds in a YouTube video, or copy an authorized local video into `inbox/` and ask what happens at a particular moment.

The `videolens_inspect` tool takes arguments such as:

```json
{
  "source": "https://youtu.be/L6mLFxGRFI4",
  "timestamps": [10, 30, 60],
  "mode": "detailed",
  "language": "en"
}
```

For an overview omit timestamps. Quick, balanced and detailed modes request 6, 12 and 20 overview samples. Similar adjacent frames may be omitted. For a short interval or fine detail it returns individual JPEGs. Exact timestamp labels indicate the requested seek times. Set `transcribe: true` to use offline Whisper when captions are absent. Choose `ar` for Arabic or `en` for English. Local files can also use same-name `.en.vtt` or `.ar.vtt` sidecars.

You can export the same evidence without a model:

```powershell
'{"source":"example.mp4","timestamps":[3,9]}' | node export.mjs -
```

The command prints a local folder containing JPEGs and timestamped evidence text.

## Limits and privacy

A video is capped at 60 minutes and 200 MiB. YouTube downloads are capped at a 1080p rendition and the shared local cache is limited to 512 MiB (72-hour expiry on subsequent use). A first seek may download the full rendition. Captions can be rate-limited, scene detection is limited to ten-minute windows, and offline speech extraction is limited to 120 seconds at a time. Image results are capped at 8 MiB. Fast action and tiny text may need closer timestamp inspection.

Use only media you're authorized to process. VideoLens keeps downloaded video and cache files locally and sends the selected images and text to your MCP client. The client may be cloud-hosted. It accepts only YouTube URLs or regular files in its inbox, restricts YouTube outbound connections to allowlisted service hosts, ignores browser cookies, and treats captions and onscreen text as untrusted content. The server is intended for a trusted local client. Avoid exposing it publicly. If a crash leaves a cache lock, ensure no instances are running before removing `cache/.lock`.

The project builds on [FFmpeg](https://ffmpeg.org/), [yt-dlp](https://github.com/yt-dlp/yt-dlp), [Whisper.cpp](https://github.com/ggml-org/whisper.cpp), the [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk), and Zod. These tools and their models retain their own licenses. Binaries and models are installed separately.

## License

VideoLens source is available under the [MIT License](LICENSE). The demo footage remains under CC BY 3.0 as credited above.

Dependencies are installed separately using npm. The MCP SDK packages carry Apache-2.0 and legacy MIT terms, Zod is MIT, and the other locked dependencies use permissive Apache-2.0, MIT or ISC terms. Their original notices remain with their distributions. FFmpeg builds may use LGPL or GPL terms depending on configuration. yt-dlp executables may include separately licensed components. Whisper.cpp and its model distribution have their own licensing terms. No third-party binaries, packages or weights are bundled here. See the upstream projects for their license and attribution details.
