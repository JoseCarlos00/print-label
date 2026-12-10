import { useEffect, useRef, useState, type MouseEvent, type Ref } from 'react';
import { Field } from './Field';
import { beginHistoryTransaction, commitHistoryTransaction } from '@/store/history';

interface TextAreaFieldProps {
	label: string;
	value: string;
	onChange: (value: string) => void;
	disabled?: boolean;
	rows?: number;
	debounceMs?: number;
	maxLength?: number;
	ref?: Ref<HTMLTextAreaElement>;
}

const DEFAULT_DEBOUNCE_MS = 120;

export function TextAreaField({
	label,
	value,
	onChange,
	disabled = false,
	rows = 2,
	debounceMs = DEFAULT_DEBOUNCE_MS,
	maxLength,
	ref,
}: TextAreaFieldProps) {
	const [inputValue, setInputValue] = useState(value);
	const latestInputValue = useRef(value);
	const onChangeRef = useRef(onChange);
	const pointerType = useRef('');
	const isEditing = useRef(false);

	// Último valor que realmente fue aceptado/guardado.
	const lastCommittedValue = useRef(value);

	// Mantiene el valor que estaba en el store antes de que el usuario
	// empezara a editar.
	const previousValue = useRef(value);

	const debounceTimer = useRef<number | null>(null);

	useEffect(() => {
		onChangeRef.current = onChange;
	}, [onChange]);

	useEffect(() => {
		// El valor cambió externamente.
		if (value === lastCommittedValue.current) {
			return;
		}

		setInputValue(value);
		latestInputValue.current = value;
		lastCommittedValue.current = value;
		previousValue.current = value;
	}, [value]);

	const commitValue = (nextValue: string) => {
		if (!nextValue.trim()) {
			return;
		}

		if (nextValue === lastCommittedValue.current) {
			return;
		}

		lastCommittedValue.current = nextValue;
		previousValue.current = nextValue;
		onChangeRef.current(nextValue);
	};

	const handleChange = (nextValue: string) => {
		setInputValue(nextValue);
		latestInputValue.current = nextValue;

		if (nextValue.trim()) {
			if (!isEditing.current) {
				isEditing.current = true;
				beginHistoryTransaction();
			}

			if (debounceTimer.current !== null) {
				window.clearTimeout(debounceTimer.current);
			}

			debounceTimer.current = window.setTimeout(() => {
				commitValue(nextValue);
				debounceTimer.current = null;
			}, debounceMs);
		}
	};

	const handleFocus = () => {
		previousValue.current = lastCommittedValue.current;
	};

	const handleClick = (event: MouseEvent<HTMLTextAreaElement>) => {
		const shouldSelectAll = pointerType.current === 'mouse';
		pointerType.current = '';

		if (shouldSelectAll) {
			event.currentTarget.select();
		}
	};

	const handleBlur = () => {
		if (debounceTimer.current !== null) {
			window.clearTimeout(debounceTimer.current);
			debounceTimer.current = null;
		}

		if (!inputValue.trim()) {
			setInputValue(previousValue.current);
			latestInputValue.current = previousValue.current;
		} else {
			commitValue(inputValue);
		}

		if (isEditing.current) {
			isEditing.current = false;
			commitHistoryTransaction();
		}
	};

	useEffect(() => {
		return () => {
			if (debounceTimer.current !== null) {
				window.clearTimeout(debounceTimer.current);
				debounceTimer.current = null;
			}

			if (isEditing.current) {
				const pendingValue = latestInputValue.current;
				if (pendingValue.trim() && pendingValue !== lastCommittedValue.current) {
					lastCommittedValue.current = pendingValue;
					previousValue.current = pendingValue;
					onChangeRef.current(pendingValue);
				}
				isEditing.current = false;
				commitHistoryTransaction();
			}
		};
	}, []);

	return (
		<Field
			label={label}
			disabled={disabled}
		>
			<textarea
				ref={ref}
				value={inputValue}
				rows={rows}
				maxLength={maxLength}
				disabled={disabled}
				onChange={(e) => handleChange(e.target.value)}
				onPointerDown={(e) => {
					pointerType.current = e.pointerType;
				}}
				onClick={handleClick}
				onFocus={handleFocus}
				onBlur={handleBlur}
				className='mt-1 w-full rounded-md border border-app-border bg-app-surface p-1 text-app-text'
			/>

			{maxLength != null && (
				<div className='mt-1 text-right text-xs text-app-text-muted'>
					{inputValue.length} / {maxLength}
				</div>
			)}
		</Field>
	);
}
