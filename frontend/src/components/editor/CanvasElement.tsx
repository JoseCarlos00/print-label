import { useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { BringToFront, SendToBack, RotateCw, Copy, Trash } from 'lucide-react';
import type { LabelElement } from 'shared';
import { useEditorStore } from '@/store/useEditorStore';
import { beginHistoryTransaction, commitHistoryTransaction } from '@/store/history';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { mmToPx, pxToMm } from '@/utils/scale';
import { cn } from "@/lib/utils";

import { BarcodePreview } from './previews/BarcodePreview';
import { ImagePreview } from './previews/ImagePreview';
import { PreviewErrorBoundary } from './previews/PreviewErrorBoundary';
import { QrPreview } from './previews/QrPreview';
import { ShapePreview } from './previews/ShapePreview';
import { TextPreview } from './previews/TextPreview';
import { OutOfBoundsWarning } from './OutOfBoundsWarning';
import { getElementBounds } from '@/utils/geometry/elementBounds';

interface CanvasElementProps {
	element: LabelElement;
	isSelected: boolean;
	canvasWidthMm: number;
	canvasHeightMm: number;
	zoomScale?: number;

	onNaturalSizeChange: (
		elementId: string,
		size: {
			width: number;
			height: number;
		},
	) => void;

	onDragPositionChange: (elementId: string, x: number, y: number) => void;
	onDragEnd: () => void;
	onRequestOpenPropertiesPanel: () => void;
}

interface Actions {
	rotateElement: (id: string) => void;
	duplicateElement: (id: string) => void;
	removeElement: (id: string) => void;
	bringToFront: (id: string) => void;
	sendToBack: (id: string) => void;
}

export function CanvasElement({
	element,
	isSelected,
	canvasWidthMm,
	canvasHeightMm,
	zoomScale = 1,
	onNaturalSizeChange,
	onDragPositionChange,
	onDragEnd,
	onRequestOpenPropertiesPanel,
}: CanvasElementProps) {
	const selectElement = useEditorStore((s) => s.selectElement);
	const rotateElement = useEditorStore((s) => s.rotateElement);
	const duplicateElement = useEditorStore((s) => s.duplicateElement);
	const removeElement = useEditorStore((s) => s.removeElement);
	const requestContentFocus = useEditorStore((s) => s.requestContentFocus);
	const bringToFront = useEditorStore((s) => s.bringToFront);
	const sendToBack = useEditorStore((s) => s.sendToBack);
	const isDesktop = useMediaQuery('(min-width: 64rem)');

	const actions: Actions = {
		rotateElement,
		duplicateElement,
		removeElement,
		bringToFront,
		sendToBack,
	};

	const dragOffsetMm = useRef<{ dx: number; dy: number } | null>(null);
	const draggable = !element.positionLocked;

	const elementRef = useRef<HTMLDivElement>(null);
	const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });

	const cursorToMm = (e: PointerEvent<HTMLDivElement>) => {
		const canvasRect = e.currentTarget.parentElement!.getBoundingClientRect();
		return {
			x: pxToMm((e.clientX - canvasRect.left) / zoomScale),
			y: pxToMm((e.clientY - canvasRect.top) / zoomScale),
		};
	};

	const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
		e.stopPropagation();

		if ((e.target as HTMLElement).closest('[data-element-toolbar]')) return;

		selectElement(element.id);
		if (!draggable) return;

		beginHistoryTransaction();

		e.currentTarget.setPointerCapture(e.pointerId);
		const cursor = cursorToMm(e);
		dragOffsetMm.current = { dx: cursor.x - element.x, dy: cursor.y - element.y };
	};

	const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
		if (!draggable || !dragOffsetMm.current) return;

		const cursor = cursorToMm(e);

		const xMm = cursor.x - dragOffsetMm.current.dx;
		const yMm = cursor.y - dragOffsetMm.current.dy;

		onDragPositionChange(element.id, xMm, yMm);
	};

	const handlePointerUp = () => {
		dragOffsetMm.current = null;
		commitHistoryTransaction();
		onDragEnd();
	};

	const handleClick = (e: MouseEvent<HTMLDivElement>) => {
		if ((e.target as HTMLElement).closest('[data-element-toolbar]')) return;

		onRequestOpenPropertiesPanel();
	};

	const handleDoubleClick = (e: MouseEvent<HTMLDivElement>) => {
		if (!isDesktop) return;

		e.stopPropagation();

		if ((e.target as HTMLElement).closest('[data-element-toolbar]')) return;

		selectElement(element.id);
		requestContentFocus(element.id);
	};

	// offsetWidth/offsetHeight ignoran `transform`, así que dan el tamaño
	// SIN ROTAR del elemento aunque ya tenga rotate() aplicado. Lo necesitamos
	// para compensar la posición a 90°/270°, donde ancho y alto se intercambian.
	useLayoutEffect(() => {
		const node = elementRef.current;
		if (!node) return;

		const observer = new ResizeObserver(() => {
			const size = {
				width: node.offsetWidth,
				height: node.offsetHeight,
			};

			setNaturalSize(size);
			onNaturalSizeChange(element.id, size);
		});
		observer.observe(node);
		return () => observer.disconnect();
	}, [element.id, onNaturalSizeChange]);

	const bounds = getElementBounds(element, naturalSize);

	const hasMeasured = naturalSize.width > 0 && naturalSize.height > 0;

	const isOutOfBounds =
		hasMeasured &&
		(bounds.left < 0 || bounds.top < 0 || bounds.right > canvasWidthMm || bounds.bottom > canvasHeightMm);

	const isSideways = element.rotation === 90 || element.rotation === 270;

	const offsetXPx = isSideways ? (naturalSize.height - naturalSize.width) / 2 : 0;

	const offsetYPx = isSideways ? (naturalSize.width - naturalSize.height) / 2 : 0;

	return (
		<>
			<div
				ref={elementRef}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				onPointerCancel={handlePointerUp}
				onClick={handleClick}
				onDoubleClick={handleDoubleClick}
				style={{
					position: 'absolute',
					left: mmToPx(element.x) + offsetXPx,
					top: mmToPx(element.y) + offsetYPx,
					transform: `rotate(${element.rotation}deg)`,
					cursor: draggable ? 'move' : 'default',
				}}
				className={cn(
					'select-none',
					draggable && 'touch-none',
					isSelected 
						? 'outline-2 outline-app-accent-500'
						: isOutOfBounds && 'outline-2 outline-red-500',
				)}
			>
				<ElementPreview element={element} />

				{isSelected && (
					<ActionsButtons
						element={element}
						actions={actions}
					/>
				)}
			</div>

			{isOutOfBounds && (
				<OutOfBoundsWarning
					x={mmToPx(bounds.centerX)}
					y={mmToPx(bounds.centerY)}
				/>
			)}
		</>
	);
}

function ElementPreview({ element }: { element: LabelElement }) {
	switch (element.type) {
		case 'text':
			return (
				<PreviewErrorBoundary resetKey={element}>
					<TextPreview element={element} />
				</PreviewErrorBoundary>
			);

		case 'barcode':
			return (
				<PreviewErrorBoundary resetKey={element}>
					<BarcodePreview element={element} />
				</PreviewErrorBoundary>
			);

		case 'qr':
			return (
				<PreviewErrorBoundary resetKey={element}>
					<QrPreview element={element} />
				</PreviewErrorBoundary>
			);

		case 'image':
			return (
				<PreviewErrorBoundary resetKey={element}>
					<ImagePreview element={element} />
				</PreviewErrorBoundary>
			);

		case 'shape':
			return (
				<PreviewErrorBoundary resetKey={element}>
					<ShapePreview element={element} />
				</PreviewErrorBoundary>
			);
	}
}

interface ActionsButtonsProps {
	element: LabelElement;
	actions: Actions;
}

function ActionsButtons({ element, actions }: ActionsButtonsProps) {
	return (
		<div
			data-element-toolbar
			className='absolute -top-8 left-0 flex gap-1 rounded-md bg-app-bg p-1 shadow'
		>
			<button
				title='Traer al frente'
				onClick={(e) => {
					e.stopPropagation();
					actions.bringToFront(element.id);
				}}
				className='rounded px-1.5 text-xs hover:bg-app-border cursor-pointer'
			>
				<BringToFront className='size-3.5' />
			</button>

			<button
				title='Enviar atrás'
				onClick={(e) => {
					e.stopPropagation();
					actions.sendToBack(element.id);
				}}
				className='rounded px-1.5 text-xs hover:bg-app-border cursor-pointer'
			>
				<SendToBack className='size-3.5' />
			</button>

			<button
				title='Rotar'
				onClick={(e) => {
					e.stopPropagation();
					actions.rotateElement(element.id);
				}}
				className='rounded px-1.5 text-xs hover:bg-app-border cursor-pointer'
			>
				<RotateCw className='size-3.5' />
			</button>

			<button
				title='Duplicar'
				onClick={(e) => {
					e.stopPropagation();
					actions.duplicateElement(element.id);
				}}
				className='rounded px-1.5 text-xs hover:bg-app-border cursor-pointer'
			>
				<Copy className='size-3.5' />
			</button>

			<button
				title='Eliminar'
				onClick={(e) => {
					e.stopPropagation();
					actions.removeElement(element.id);
				}}
				className='rounded px-1.5 text-xs text-red-400 hover:bg-app-border cursor-pointer'
			>
				<Trash className='size-3.5' />
			</button>
		</div>
	);
}
