import type { ReactNode } from 'react';

interface DataTableProps {
  caption: string;
  columns: string[];
  rows: { key: string | number; cells: ReactNode[]; current?: boolean }[];
  small?: boolean;
}

/** Numeric table: first column is the row header, the rest are right-aligned figures. */
export const DataTable = ({ caption, columns, rows, small }: DataTableProps) => (
  <table className={`w-full tabular-nums ${small ? 'text-xs' : 'text-sm'}`}>
    <caption className="sr-only">{caption}</caption>
    <thead className="sticky top-0 bg-surface">
      <tr className="text-xs text-muted">
        {columns.map((column, i) => (
          <th key={column} scope="col" className={`py-1.5 font-medium ${i === 0 ? 'text-left' : 'pl-3 text-right'}`}>{column}</th>
        ))}
      </tr>
    </thead>
    <tbody>
      {rows.map(({ key, cells: [head, ...cells], current }) => (
        <tr key={key} className={`border-t border-line ${current ? 'font-semibold text-accent' : ''}`}>
          <th scope="row" className="py-1.5 text-left font-[inherit]">{head}</th>
          {cells.map((cell, i) => (
            <td key={i} className="py-1.5 pl-3 text-right whitespace-nowrap">{cell}</td>
          ))}
        </tr>
      ))}
    </tbody>
  </table>
);
