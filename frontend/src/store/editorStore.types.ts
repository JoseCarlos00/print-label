import type { BarcodeElement, LabelElement, PrinterProfile, QrElement, ShapeType, StateTemplate, Template, TextElement,
} from 'shared';

export type ElementType =
  | TextElement['type']
  | BarcodeElement['type']
  | QrElement['type'];
	
export type ElementPatch = Partial<TextElement> | Partial<BarcodeElement> | Partial<QrElement>;

export type EditorPanelTab = 'panel' | 'templates';

export interface EditorState {
	/** null = etiqueta nueva, no viene de ninguna plantilla existente */
	templateId: string | null;
	templateName: string;
	isPublic: boolean;

	/** state de la plantilla cargada (approved/pending/rejected); null si es nueva */
	loadedTemplateState: StateTemplate | null;

	profile: PrinterProfile | null;
	elements: LabelElement[];
	selectedElementId: string | null;
	mobilePanelOpen: boolean;
	mobilePanelTab: EditorPanelTab;

	focusContentRequest: number; // Solicita focus en el input content
	focusContentElementId: string | null;

	clipboardElement: LabelElement | null;

	/** true si hay cambios hechos después del último load/reset/guardado exitoso */
	isDirty: boolean;
}

export interface EditorActions {
	setProfile: (profile: PrinterProfile | null) => void;
	addElement: (type: ElementType) => void;
	addImageElement: (src: string, widthPx: number, heightPx: number) => void;
	addShapeElement: (shape: ShapeType) => void;
	updateElement: (id: string, changes: Partial<LabelElement>) => void;
	removeElement: (id: string) => void;
	duplicateElement: (id: string) => void;
	rotateElement: (id: string) => void;
	clearElements: () => void;
	selectElement: (id: string | null) => void;
	setMobilePanelOpen: (open: boolean) => void;
	setMobilePanelTab: (tab: EditorPanelTab) => void;
	setTemplateMeta: (
		meta: Partial<
			Pick<EditorState, 'templateId' | 'templateName' | 'isPublic' | 'loadedTemplateState'>
		>,
	) => void;
	loadTemplate: (template: Template) => void;
	newDocument: () => void;
	resetEditor: () => void;
	requestContentFocus: (elementId: string) => void;
	consumeContentFocus: (elementId: string) => void;
	copyElement: (id: string) => void;
	pasteElement: () => void;
	bringToFront: (id: string) => void;
	sendToBack: (id: string) => void;
}

export type EditorStore = EditorState & EditorActions;
