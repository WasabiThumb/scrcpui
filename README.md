# scrcpui
A quick and dirty cross-platform frontend for
[scrcpy](https://github.com/Genymobile/scrcpy), made with Electron.
This was created to simplify streaming from the
Meta Quest 2/3 to a Linux PC/Steam Deck, but works
fine for other use cases.

![](doc/demo.png)

## Features
- Automatic installation of scrcpy
- Quick TCP/IP setup to establish wireless connections
- Basic support for options (disable audio, fullscreen, crop)

## Known Issues

### Failure to boot on Steam Deck
On the Steam Deck in Game Mode, the application may fail to start.
To work around this issue, [add ``--no-sandbox`` to the launch flags](https://steamcommunity.com/app/1675200/discussions/1/4826187053916237100/#c4826187053917095217).
Read more about sandboxing and its security implications
[here](https://www.electronjs.org/docs/latest/tutorial/sandbox).

### Video issues on Quest 2/3
The latest versions of scrcpy appear to have unreliable streaming
behavior with the Quest 2/3, causing flickering or completely black
output ([#5913](https://github.com/Genymobile/scrcpy/issues/5913), [#6003](https://github.com/Genymobile/scrcpy/issues/6003)).
Currently, a fix is available on [this branch by joranmarcy](https://github.com/joranmarcy/scrcpy/tree/fix/opengl-discard-blackframes).
You may build it from source or use [this binary for Linux x86-64](https://mega.nz/file/laJETBpB#-Otpfe75PaUwij-cTsfhsJxj9Dx8vEotTLTCNYQHM0k)
courtesy of me. To use this version with scrcpui:

1. Locate the toolchain directory (``~/.config/scrcpui/tool``).
2. Create a directory for the patched version of scrcpy, e.g. ``3.3.1-quest``.
3. Extract the ``.tar.gz`` into the newly created directory or otherwise place
   the ``scrcpy``/``scrcpy.exe``, ``adb``/``adb.exe`` and ``scrcpy-server`` files inside.
4. Write the new version string into ``.version`` so that scrcpui knows to use it.
   A trailing newline is not required. In this case, ``echo "3.3.1-quest" > .version``
   should suffice.
5. Start scrcpui and use as usual. When the process log appears,
   check that the ``Includes fix for Meta Quest 2/3/3s`` text is present
   (hardcoded by joranmarcy [here](https://github.com/joranmarcy/scrcpy/blob/f69b73c0b44af1d56b7e76c2a4da014c45ea6d8c/app/src/main.c#L35)).

## Tips

### Crop options for Quest 2/3
| Headset | Crop |          Notes           |
|:-:|:-:|:------------------------:|
| Quest 2 | ``1600:900:2017:510`` |      Landscape view      |
| Quest 2 | ``1450:1450:200:200`` | Square view, maximal FOV |
| Quest 3 | ``1280:1104:588:552`` | Left eye |
| Quest 3 | ``2064:2208:2064:100`` |                          |

## Roadmap
- Support more scrcpy options
  - Support for video bitrate
  - Support for angle ([#5455](https://github.com/Genymobile/scrcpy/pull/5455)) to improve Quest 3 support
- In-app support for alternative scrcpy versions
- Crop presets for Quest 2/3
- Reorganize frontend code

## License
```text
Copyright 2025 Xavier Pedraza

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```