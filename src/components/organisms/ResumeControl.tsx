import { getResumeText, resumeFields } from "@libs/getResumeText";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import ContentCopyOutlinedIcon from "@mui/icons-material/ContentCopyOutlined";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Snackbar,
} from "@mui/material";
import { useEffect, useRef, useState } from "react";

const fields = [{ title: "전체 이력서", text: getResumeText() }, ...resumeFields];

export default function ResumeControl() {
  const [open, setOpen] = useState(false);
  const [command, setCommand] = useState("");
  const [preview, setPreview] = useState<number | null>(null);
  const [unknown, setUnknown] = useState(false);
  const [message, setMessage] = useState("");
  const previousFocus = useRef<HTMLElement | null>(null);

  function closeCommand() {
    setOpen(false);
    setCommand("");
    setUnknown(false);
    previousFocus.current?.focus();
    previousFocus.current = null;
  }

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const editing = target?.closest(
        'input, textarea, select, [contenteditable="true"], [role="dialog"]',
      );
      if (event.isComposing) return;
      if (
        event.key === "/" &&
        !editing &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
      ) {
        event.preventDefault();
        previousFocus.current = document.activeElement as HTMLElement;
        setOpen(true);
      }
      if (event.key === "Escape" && previousFocus.current) closeCommand();
      if (
        event.ctrlKey &&
        event.shiftKey &&
        event.altKey &&
        event.key.toLowerCase() === "p"
      ) {
        event.preventDefault();
        window.print();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  function closePreview() {
    setPreview(null);
    setMessage("");
  }

  async function copy(index: number) {
    try {
      await navigator.clipboard.writeText(fields[index].text);
      setMessage(index === 0 ? "전체 이력서를 복사했습니다." : "선택한 항목을 복사했습니다.");
    } catch {
      setMessage("클립보드에 접근할 수 없습니다. 미리보기에서 직접 선택해 복사해 주세요.");
    }
  }

  return (
    <>
      {open && (
        <form
          className="resume-command"
          aria-label="명령 입력"
          onSubmit={(event) => {
            event.preventDefault();
            if (command === "copyResume") {
              closeCommand();
              setPreview(0);
            } else setUnknown(true);
          }}
        >
          <label htmlFor="resume-command-input">명령</label>
          <input
            id="resume-command-input"
            autoFocus
            value={command}
            onChange={(event) => setCommand(event.target.value)}
            autoComplete="off"
          />
          <Button type="submit">실행</Button>
          <IconButton onClick={closeCommand} aria-label="명령 닫기">
            <CloseOutlinedIcon />
          </IconButton>
        </form>
      )}
      <Dialog
        open={preview !== null}
        onClose={closePreview}
        aria-labelledby="resume-preview-title"
        maxWidth="md"
        fullWidth
        className="resume-preview"
      >
        <DialogTitle id="resume-preview-title">
          이력서 미리보기
          <IconButton onClick={closePreview} aria-label="미리보기 닫기">
            <CloseOutlinedIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <label htmlFor="resume-field">복사할 항목</label>
          <select
            id="resume-field"
            value={preview ?? 0}
            onChange={(event) => {
              setPreview(Number(event.target.value));
              setMessage("");
            }}
          >
            {fields.map(({ title }, index) => (
              <option key={title} value={index}>
                {title}
              </option>
            ))}
          </select>
          <textarea
            key={preview}
            readOnly
            aria-label="복사할 내용"
            value={fields[preview ?? 0].text}
          />
        </DialogContent>
        <DialogActions>
          <span role="status">{message}</span>
          <Button
            variant={preview ? "outlined" : "contained"}
            onClick={() => copy(0)}
          >
            전체 복사
          </Button>
          {preview !== null && preview > 0 && (
            <Button
              variant="contained"
              startIcon={<ContentCopyOutlinedIcon />}
              onClick={() => copy(preview)}
            >
              항목 복사
            </Button>
          )}
        </DialogActions>
      </Dialog>
      <Snackbar open={unknown} onClose={() => setUnknown(false)}>
        <Alert severity="error" onClose={() => setUnknown(false)}>
          알 수 없는 명령입니다.
        </Alert>
      </Snackbar>
    </>
  );
}
