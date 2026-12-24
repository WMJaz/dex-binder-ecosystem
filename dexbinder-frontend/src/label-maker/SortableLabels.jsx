import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DndContext, DragOverlay, KeyboardSensor, MeasuringStrategy, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

// Drag and drop to change the order of the labels (the print order).
// - Computer: press the grip handle (⋮⋮) and drag.
// - Phone: hold the grip or the label's name row for half a second, then drag. Moving the finger sooner just scrolls.
// - Keyboard: focus the grip, Space to pick up, arrow keys to move, Space to drop, Escape to cancel.
// While dragging, every label shows folded, so the list is short; the dragged one floats above the page.
// noun: what the items are called when read aloud ("label", "card")
export default function SortableLabels({ items, onMove, render, noun = "label" }) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 500, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const [activeId, setActiveId] = useState(null);
  const dropped = useRef(0); // when the last drag ended, so the tap that ends a drag doesn't also open the label
  const ids = items.map((it) => it.id);
  const active = items.find((it) => it.id === activeId);

  const nameOf = (id) => items.find((it) => it.id === id)?.name || noun;
  const place = (id) => `place ${ids.indexOf(id) + 1} of ${ids.length}`;
  const accessibility = {
    screenReaderInstructions: {
      draggable: `To move this ${noun}, press Space or Enter. Use the up and down arrow keys to move it, Space or Enter to drop it, and Escape to cancel.`,
    },
    announcements: {
      onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}, at ${place(active.id)}.`,
      onDragOver: ({ active, over }) => (over ? `${nameOf(active.id)} is moving to ${place(over.id)}.` : `${nameOf(active.id)} is outside the list.`),
      onDragEnd: ({ active, over }) => (over ? `${nameOf(active.id)} dropped at ${place(over.id)}.` : `${nameOf(active.id)} is back in its place.`),
      onDragCancel: ({ active }) => `Moving cancelled. ${nameOf(active.id)} is back in its place.`,
    },
  };

  const end = () => {
    setActiveId(null);
    dropped.current = Date.now();
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }} // labels fold when a drag starts, so measure again
      accessibility={accessibility}
      onDragStart={({ active, activatorEvent }) => {
        setActiveId(active.id);
        if (activatorEvent?.type?.startsWith("touch")) navigator.vibrate?.(15); // a short buzz on Android
      }}
      onDragEnd={({ active, over }) => {
        end();
        if (over && active.id !== over.id) onMove(active.id, over.id);
      }}
      onDragCancel={end}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {items.map((it, i) => (
          <Row key={it.id} id={it.id} dragging={Boolean(activeId)} justDropped={() => Date.now() - dropped.current < 400} render={(drag) => render(it, i, drag)} />
        ))}
      </SortableContext>
      {createPortal(
        <DragOverlay dropAnimation={{ duration: 180, easing: "ease-out" }}>{active ? render(active, ids.indexOf(active.id), { overlay: true, compact: true }) : null}</DragOverlay>,
        document.body
      )}
    </DndContext>
  );
}

function Row({ id, dragging, justDropped, render }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return render({
    ref: setNodeRef,
    style: { transform: CSS.Translate.toString(transform), transition },
    grip: { ...attributes, onMouseDown: listeners?.onMouseDown, onKeyDown: listeners?.onKeyDown, onTouchStart: listeners?.onTouchStart },
    hold: { onTouchStart: listeners?.onTouchStart }, // the name row: hold to drag on a phone (not with a mouse)
    compact: dragging,
    placeholder: isDragging,
    justDropped,
  });
}
