# dsh-vieneu-tts

English | [Tiếng Việt](README.vi.md)

A [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH) plugin that reads assistant replies aloud in Vietnamese. It adds 33 [VieNeu-TTS](https://github.com/pnnbao97/VieNeu-TTS) voices (Northern, Central and Southern) to DSH's built-in **Read aloud** feature. Speech is made by a VieNeu server on your own computer, so there is no per-character fee and the text is not sent to a cloud speech service.

![Choosing a VieNeu voice on the Read aloud page](docs/read-aloud.png)

## Requirements

- DSH 0.3 or 0.4 with the web interface. Tested on 0.3.0-rc.4 and 0.4.0-alpha.1, on macOS.
- A running [VieNeu-TTS-Rust](https://github.com/vuisme/VieNeu-TTS-Rust) server. Tested with v0.2.7 and its default `base` model.

## Install

**1. Start VieNeu.** Download the build for your system from [VieNeu releases](https://github.com/vuisme/VieNeu-TTS-Rust/releases/latest), extract it, then run in that folder:

```sh
./vieneu download
./vieneu serve --host 127.0.0.1 --port 8080
```

The first command downloads the voice model (about 350–400 MB). Keep the second one running while you use Read aloud.

**2. Turn on Read aloud** in DSH: open **Plugins**, find **Read aloud** under the experimental plugins, and enable it. Do this before the next step, because the plugin installed last decides which speech service is used.

**3. Install this plugin**, then restart DSH:

```sh
dsh plugin --profile web add dsh-vieneu-tts
```

## Use

- **Listen:** select the speaker button under a reply. Select it again to stop.
- **Change the voice:** open **Plugins > Read aloud**, choose a voice, and select the speaker button beside it to hear a sample.
- **Change the speed, style or server address:** open **Plugins > VieNeu Vietnamese voices** and use the form in its settings. Saved changes apply from the next part that is read, without a restart.

DSH's Read aloud page still says that synthesis is billed by DeepSeek. That text describes DSH's own voices and does not apply while a VieNeu voice is selected.

## Configuration

The defaults work with the commands above. Speed, style and server address can be changed in DSH, as described above. For the other settings, edit the `vieneu-tts` entry in `~/.dsh/profiles/web/cordis.patch.yml`, or add it if it is missing, then restart DSH:

```yaml
- id: vieneu-tts
  config:
    maxCharacters: 2000
```

| Setting | Default | Meaning |
| --- | --- | --- |
| `speed` | `1` | Reading speed, from `0.5` to `2` |
| `style` | `auto` | Reading style: `auto`, `tu_nhien` (natural), `tin_tuc` (news) or `doc_truyen` (storytelling) |
| `baseURL` | `http://127.0.0.1:8080` | Address of the VieNeu server |
| `apiKeyFile` | `~/.local/share/vieneu/api-key` | File holding the server's key; not needed if the server has no key. Write a full path here, not `~` |
| `voices` | the 33 built-in voices | Menu name to VieNeu voice id. Your list replaces the built-in one, and the first entry is the default |
| `sampleRate` | `48000` | Audio rate of the model. VieNeu's `nano` model uses `24000` and has its own voice ids |
| `maxCharacters` | `5000` | Longest text sent in one request |
| `idleTimeoutMs` | `30000` | How long to wait for audio before reporting an error |

If VieNeu runs with `--api-key` or `VIENEU_API_KEY`, save the same key in the `apiKeyFile` file. Reply text is sent to `baseURL`, so use an address you trust if you change it.

## Performance

VieNeu uses every CPU core by default, which is more than reading aloud needs. The number of threads is set when the server starts, so it is not in the plugin's settings:

```sh
./vieneu serve --host 127.0.0.1 --port 8080 --threads 4
```

On an Apple M1 Pro (6 performance and 2 efficiency cores), 4 threads used 35% less CPU time than the default and took 3% longer, still about four times faster than playback. 6 threads were the fastest there. Other computers will differ.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| The voice menu shows DeepSeek voices, or the log says `Read aloud uses "deepseek-tts"` | Read aloud was enabled after this plugin. Run `dsh plugin --profile web remove dsh-vieneu-tts`, add it again, and restart DSH |
| "Speech synthesis is unavailable right now" | The VieNeu server is not running, or `baseURL` is wrong |
| The log says `VieNeu answered HTTP 401` | The server requires a key: put it in the `apiKeyFile` file |
| The log says `VieNeu speaks at 24000 Hz` | The server runs the `nano` model: set `sampleRate` and `voices`, or use the `base` model |

## Development

```sh
node --test
```

The plugin is plain JavaScript with no build step. The tests use a local fake server and need neither DSH nor VieNeu.

## License and credits

[MIT](LICENSE). This package contains no VieNeu code, model or audio. The voices come from [VieNeu-TTS](https://github.com/pnnbao97/VieNeu-TTS) by Pham Nguyen Ngoc Bao and its [VieNeu-TTS-v3-Turbo](https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo) model; the server is [VieNeu-TTS-Rust](https://github.com/vuisme/VieNeu-TTS-Rust) by vuisme. All three are separate projects released under Apache-2.0. This is a community plugin, not affiliated with DeepSeek or the VieNeu authors.
