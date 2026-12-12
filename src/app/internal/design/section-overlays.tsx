"use client";
import { useState } from "react";
import {
  AlertDialog,
  Button,
  Dialog,
  DialogTrigger,
  IconButton,
  Menu,
  MenuItem,
  MenuSection,
  MenuSeparator,
  MenuTrigger,
  Modal,
  Popover,
  Sheet,
  SubmenuTrigger,
  TextArea,
  toast,
} from "@/ui";
import { Icon } from "@/icons";
import { Pair, Row, Section } from "./kit";

function OverlaysSpecimen() {
  const [confirmOpen, setConfirmOpen] = useState(false);
  return (
    <div>
      <Row label="menu">
        <MenuTrigger>
          <Button variant="secondary" iconEnd={<Icon name="chevron-down" />}>
            <span className="font-mono">V12</span>
          </Button>
          <Menu onAction={(key) => toast(`Menu: ${String(key)}`)}>
            <MenuSection title="This version">
              <MenuItem id="compare" icon={<Icon name="compare" />} shortcut="c">
                Compare with parent
              </MenuItem>
              <MenuItem id="alternative" icon={<Icon name="alternative" />} shortcut="mod+shift+n">
                New alternative from here
              </MenuItem>
              <SubmenuTrigger>
                <MenuItem id="export" icon={<Icon name="export" />}>
                  Export
                </MenuItem>
                <Menu onAction={(key) => toast(`Export: ${String(key)}`)}>
                  <MenuItem id="glb">GLB (glTF binary)</MenuItem>
                  <MenuItem id="png">Front view PNG</MenuItem>
                </Menu>
              </SubmenuTrigger>
            </MenuSection>
            <MenuSeparator />
            <MenuItem id="restore" description="Creates a new version with this state">
              Restore as latest
            </MenuItem>
            <MenuItem id="delete-alt" tone="danger" isDisabled>
              Delete alternative
            </MenuItem>
          </Menu>
        </MenuTrigger>
        <MenuTrigger>
          <IconButton label="View options" icon={<Icon name="views" />} />
          <Menu selectionMode="multiple" defaultSelectedKeys={["grid"]}>
            <MenuItem id="grid">Floor grid</MenuItem>
            <MenuItem id="seams">Seams</MenuItem>
            <MenuItem id="pins">Note pins</MenuItem>
          </Menu>
        </MenuTrigger>
      </Row>
      <Row label="popover">
        <DialogTrigger>
          <Button variant="quiet">Fabric details</Button>
          <Popover placement="bottom start" className="w-64 p-3">
            <Dialog aria-label="Fabric details" hideClose className="[&>div]:p-0">
              <p className="m-0 text-[13px] text-ink">Washed linen</p>
              <p className="m-0 mt-1 text-[12px] text-ink-3">100% linen · 210 g/m² · plain weave</p>
            </Dialog>
          </Popover>
        </DialogTrigger>
      </Row>
      <Row label="dialog">
        <DialogTrigger>
          <Button variant="primary">Request sign-off</Button>
          <Modal>
            <Dialog
              title="Request sign-off"
              description="V12 · Linen chore coat"
              footer={
                <>
                  <Button slot="close" variant="quiet" size="sm">
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    slot="close"
                    onPress={() => toast.success("Sign-off requested", { description: "Specimen only — nothing was sent." })}
                  >
                    Request sign-off
                  </Button>
                </>
              }
            >
              <TextArea label="Message to the art director" placeholder="What should they look at?" />
            </Dialog>
          </Modal>
        </DialogTrigger>
        <DialogTrigger>
          <Button variant="secondary">Version history</Button>
          <Sheet>
            <Dialog title="Version history" description="Line · 12 versions">
              <p className="m-0">A side sheet slides from the end edge (280 ms) and returns focus on close.</p>
            </Dialog>
          </Sheet>
        </DialogTrigger>
        <Button variant="danger" onPress={() => setConfirmOpen(true)}>
          Delete alternative…
        </Button>
        <AlertDialog
          isOpen={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Delete “Oxblood colourway”?"
          description="Its 4 versions stay in history and keep their credits. The alternative disappears from the switcher."
          confirmLabel="Delete alternative"
          onConfirm={() => new Promise((resolve) => window.setTimeout(resolve, 900))}
        />
      </Row>
      <Row label="toast">
        <Button size="sm" onPress={() => toast("Draft saved locally")}>
          Neutral
        </Button>
        <Button size="sm" onPress={() => toast.success("V12 saved", { description: "Linen chore coat · Line" })}>
          Success
        </Button>
        <Button size="sm" onPress={() => toast.error("Upload failed", { description: "The GLB is larger than 80 MB." })}>
          Error
        </Button>
        <Button
          size="sm"
          onPress={() => toast("Version restored", { action: { label: "Undo", onAction: () => toast("Undone") } })}
        >
          With action
        </Button>
      </Row>
    </div>
  );
}

export function OverlaysSection() {
  return (
    <Section id="overlays" title="Overlays" note="Menus, popovers and dialogs open on the surface they were triggered from.">
      <Pair>
        <OverlaysSpecimen />
      </Pair>
    </Section>
  );
}
