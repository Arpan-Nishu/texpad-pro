# TeXPad — offline LaTeX editor with an AI chat assistant

An Overleaf-style LaTeX editor that runs entirely on your own Windows PC.
After the one-time setup below, no internet connection is needed.

## One-time setup (Windows)

1. **TeX Live**: you already have it. TeXPad finds it automatically, even if it is not on PATH.
2. **Python 3**: install from <https://www.python.org/downloads/>.
   Tick **"Add python.exe to PATH"** during setup.
   Or open PowerShell and run `winget install Python.Python.3.12`.
3. **AI assistant (optional but recommended)**:
   - Install **Ollama** from <https://ollama.com/download>.
   - Open PowerShell and download a model once:
     ```
     ollama pull qwen2.5-coder:7b
     ```
     This model is about 4.7 GB and is good at LaTeX. Use `qwen2.5-coder:3b` on PCs with 8 GB of RAM or less.
     If you have a strong GPU, `qwen2.5-coder:14b` gives better answers.
   - Ollama then runs in the background and works offline.

## Starting it

Unzip the folder anywhere, for example `Documents\TeXPad`, and double-click **`Start TeXPad.bat`**.
Your browser opens at `http://127.0.0.1:8765`. Keep the black window open while you work, and close it to stop TeXPad.

Your projects are ordinary folders in `C:\Users\<you>\TeXPad Projects`.
You can edit them with other tools too, and TeXPad reloads changed files when you switch back to it.

## What you get

**Projects**
- Templates: article, journal paper with bibliography, multi-chapter thesis, Beamer, tikzposter poster, letter.
- Upload or download projects as .zip files, which works with Overleaf's "Download source" and upload.
- Rename, copy and delete projects. Deleted projects go to a `.trash` folder.

**Editor**
- LaTeX syntax highlighting, line numbers and bracket matching.
- Autocomplete for commands, environments, packages, `\ref` labels, `\cite` keys (with title and author from your `.bib`), and file names for `\input` and `\includegraphics`.
- `\end{…}` is inserted automatically when you type `\begin{…}`.
- Folding of environments and sections, an outline panel, and multiple tabs.
- Find and replace (Ctrl+F, Ctrl+H) and search or replace across the whole project (Ctrl+Shift+F).
- Toolbar for bold, italic, lists, math, figure and table dialogs, citations and references.
- Symbol palette with Greek letters, relations, arrows and accents.
- Spell check using the Windows dictionary.
- Vim, Emacs and Sublime keybindings, editor themes, and dark mode.
- Paste an image with Ctrl+V to save it into the project and insert a figure.
- Comments on selected text: Ctrl+Alt+M, with replies and resolve.

**Compiling**
- pdfLaTeX, XeLaTeX or LuaLaTeX through latexmk, with BibTeX, Biber and makeindex run automatically.
- Auto-compile, fast draft mode (skips images), stop-on-first-error, recompile from scratch, clear cache, and an optional shell-escape for minted.
- Logs panel that groups errors, warnings and typesetting issues. Each one has a plain-English tip and clicks through to the line.
- Error and warning markers in the editor gutter.

**PDF viewer**
- Zoom (including Ctrl + mouse wheel), fit width or page, page navigation, text selection, clickable links and find in PDF.
- **SyncTeX**: double-click the PDF to jump to the source line. Use the →▣ button or Ctrl+Alt+→ to jump from code to PDF.

**History**
- Every file is versioned automatically as you edit.
- You can label versions (for example "sent to supervisor"), compare any version with the current file, and restore it. Restores can be undone with Ctrl+Z.

**AI chat (✦ AI Chat button)**
- The assistant sees your current file, your selection and your compile errors. Attach other files by typing `@filename`.
- One-click actions: **Fix errors**, Explain selection, Improve writing, Make table, Write equation, BibTeX from citation, Text → LaTeX, Figure code.
- Edits come back as change blocks that you can **Preview**, **Apply**, or **Apply & recompile**. Every change can be undone with Ctrl+Z.
- Code snippets can be inserted at the cursor, replace your selection, replace the whole file, or be saved as a new file.
- Settings: model, temperature, context size, and whether to send the file and errors.

## Differences from online Overleaf

- **No real-time multi-user collaboration and no share links.** TeXPad runs on one computer, offline.
  To work with others, exchange .zip files or put the projects folder in a synced folder such as OneDrive.
- **No rich-text "Visual Editor".** The code editor with live PDF preview is the main way to work.
- **No online template gallery.** Built-in templates are included, and any template downloaded as a .zip can be imported.
- **The AI assistant runs on your PC**, so its speed and quality depend on your hardware and the model you choose.

## Tips

- **Word count:** for exact counts, make sure `texcount` is installed in TeX Live (`tlmgr install texcount`). Otherwise TeXPad gives an approximation.
- **Missing package:** if you see "File `xyz.sty' not found", open *TeX Live Manager* and install that package.
- **Port and projects folder:** these can be changed in `config.json`, which is created on first run.
