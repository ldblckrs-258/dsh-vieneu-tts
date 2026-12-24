# dsh-vieneu-tts

English | [Tiếng Việt](README.vi.md)

A [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH) plugin that reads assistant replies aloud in Vietnamese. It adds 33 [VieNeu-TTS](https://github.com/pnnbao97/VieNeu-TTS) voices (Northern, Central and Southern) to DSH's built-in **Read aloud** feature. Speech is made by a VieNeu server on your own computer, so there is no per-character fee and the text is not sent to a cloud speech service.

![Choosing a VieNeu voice on the Read aloud page](docs/read-aloud.png)

## Requirements

- DSH 0.3 or 0.4 with the web interface. Tested on 0.3.0-rc.4 and 0.4.0-alpha.1, on macOS.
- [VieNeu-TTS-Rust](https://github.com/vuisme/VieNeu-TTS-Rust). Tested with v0.2.7 and its default `base` model.

## Install

**1. Download VieNeu.** Get the build for your system from [VieNeu releases](https://github.com/vuisme/VieNeu-TTS-Rust/releases/latest), extract it, then download the voice model (about 350–400 MB) by running this once in that folder:

```sh
./vieneu download
```

**2. Turn on Read aloud** in DSH: open **Plugins**, find **Read aloud** under the experimental plugins, and enable it. Do this before the next step, because the plugin installed last decides which speech service is used.

**3. Install this plugin.** In **Plugins**, select **Add plugin**, enter `dsh-vieneu-tts`, and select **Install**, then **Enable now**. Restart DSH if it asks you to.

You can also install it from a terminal, then restart DSH:

```sh
dsh plugin --profile web add dsh-vieneu-tts
```

**4. Set the VieNeu folder.** Open **Plugins > VieNeu Vietnamese voices**, enter the full path of the folder from step 1 in **VieNeu folder**, for example `~/vieneu`, and save. VieNeu now starts when a reply is read and stops with DSH.

### Run VieNeu yourself

Leave **VieNeu folder** empty and keep this running while you use Read aloud:

```sh
./vieneu serve --host 127.0.0.1 --port 8080 --threads 4
```

A server that already answers at the server address is always used as it is, even when the folder is set.

## Use

- **Listen:** select the speaker button under a reply. Select it again to stop.
- **Change the voice:** open **Plugins > Read aloud**, choose a voice, and select the speaker button beside it to hear a sample.
- **Change the speed, style, VieNeu folder, CPU threads or server address:** open **Plugins > VieNeu Vietnamese voices** and use the form in its settings. Saved changes apply from the next part that is read, without restarting DSH. Changing the folder, threads or address also stops the VieNeu that the plugin started, and any reading in progress.

DSH's Read aloud page still says that synthesis is billed by DeepSeek. That text describes DSH's own voices and does not apply while a VieNeu voice is selected.

## Configuration

The first five settings below can be changed in DSH, as described above. For the others, edit the `vieneu-tts` entry in `~/.dsh/profiles/web/cordis.patch.yml`, or add it if it is missing, then restart DSH:

```yaml
- id: vieneu-tts
  config:
    maxCharacters: 2000
```

| Setting | Default | Meaning |
| --- | --- | --- |
| `speed` | `1` | Reading speed, from `0.5` to `2` |
| `style` | `auto` | Reading style: `auto`, `tu_nhien` (natural), `tin_tuc` (news) or `doc_truyen` (storytelling) |
| `serverDirectory` | empty | Folder that contains the `vieneu` program. When set, the plugin starts and stops VieNeu |
| `threads` | `4` | CPU threads for the VieNeu that the plugin starts, from `1` to `16` |
| `baseURL` | `http://127.0.0.1:8080` | Address of the VieNeu server. The plugin can start VieNeu only at an `http://127.0.0.1` or `http://localhost` address |
| `apiKeyFile` | `~/.local/share/vieneu/api-key` | File holding the server's key; not needed if the server has no key. Write a full path here, not `~` |
| `voices` | the 33 built-in voices | Menu name to VieNeu voice id. Your list replaces the built-in one, and the first entry is the default |
| `sampleRate` | `48000` | Audio rate of the model. VieNeu's `nano` model uses `24000` and has its own voice ids |
| `maxCharacters` | `5000` | Longest text sent in one request |
| `idleTimeoutMs` | `30000` | How long to wait for VieNeu to start, or for audio, before reporting an error, in milliseconds |

If VieNeu runs with `--api-key` or `VIENEU_API_KEY`, save the same key in the `apiKeyFile` file. A VieNeu that the plugin starts gets the key from that file by itself.

Reply text is sent to `baseURL`, and the program in `serverDirectory` runs with your permissions, so use only an address and a folder you trust.

## Performance

VieNeu started by this plugin uses 4 CPU threads. Change this in **CPU threads** in the plugin's settings. If you run VieNeu yourself, use its `--threads` option instead; without it, VieNeu uses every CPU core, which is more than reading aloud needs.

On an Apple M1 Pro (6 performance and 2 efficiency cores), 4 threads used 35% less CPU time than using every core and took 3% longer, still about four times faster than playback. 6 threads were the fastest there. Other computers will differ.

VieNeu frees the model's memory after 10 minutes without reading, and loads it again when needed.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| The voice menu shows DeepSeek voices, or the log says `Read aloud uses "deepseek-tts"` | Read aloud was enabled after this plugin. Uninstall this plugin, install it again as in step 3, and restart DSH |
| "Speech synthesis is unavailable right now" | The DSH log, in the terminal that runs DSH, gives the reason; see the next rows |
| The log says `VieNeu did not start` | With `ENOENT`, the VieNeu folder does not contain the `vieneu` program. With `Address already in use`, another program uses that port: enter another server address, such as `http://127.0.0.1:8090`. If it mentions a missing file, run `./vieneu download` again in the VieNeu folder |
| The log says `VieNeu is not reachable` | Set the VieNeu folder, or start the server yourself and check the server address |
| The log says `VieNeu answered HTTP 401` | The server requires a key: put it in the `apiKeyFile` file |
| The log says `VieNeu speaks at 24000 Hz` | The server runs the `nano` model: set `sampleRate` and `voices`, or use the `base` model |

## Development

```sh
node --test
```

The plugin is plain JavaScript with no build step. The tests use a fake server and a fake `vieneu` program, and need neither DSH nor VieNeu.

## License and credits

[MIT](LICENSE). This package contains no VieNeu code, model or audio. The voices come from [VieNeu-TTS](https://github.com/pnnbao97/VieNeu-TTS) by Pham Nguyen Ngoc Bao and its [VieNeu-TTS-v3-Turbo](https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo) model; the server is [VieNeu-TTS-Rust](https://github.com/vuisme/VieNeu-TTS-Rust) by vuisme. All three are separate projects released under Apache-2.0. This is a community plugin, not affiliated with DeepSeek or the VieNeu authors.
