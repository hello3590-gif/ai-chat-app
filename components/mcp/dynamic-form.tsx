"use client";

import { useState, useEffect } from "react";

interface JsonSchema {
  type?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  description?: string;
  default?: unknown;
  enum?: unknown[];
}

interface DynamicFormProps {
  schema: JsonSchema;
  onSubmit: (values: Record<string, unknown>) => void;
  submitLabel?: string;
  isLoading?: boolean;
}

export function DynamicForm({ schema, onSubmit, submitLabel = "실행", isLoading = false }: DynamicFormProps) {
  const [values, setValues] = useState<Record<string, unknown>>({});

  // Initialize default values from schema
  useEffect(() => {
    if (schema.properties) {
      const defaults: Record<string, unknown> = {};
      Object.entries(schema.properties).forEach(([key, prop]) => {
        if (prop.default !== undefined) {
          defaults[key] = prop.default;
        } else if (prop.type === "boolean") {
          defaults[key] = false;
        } else if (prop.type === "number" || prop.type === "integer") {
          defaults[key] = 0;
        } else if (prop.type === "array") {
          defaults[key] = [];
        } else if (prop.type === "object") {
          defaults[key] = {};
        } else {
          defaults[key] = "";
        }
      });
      setValues(defaults);
    }
  }, [schema]);

  const handleChange = (key: string, value: unknown) => {
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Convert empty strings to undefined for optional fields
    const cleanValues: Record<string, unknown> = {};
    Object.entries(values).forEach(([key, value]) => {
      if (value !== "" && value !== undefined) {
        cleanValues[key] = value;
      }
    });
    onSubmit(cleanValues);
  };

  const renderField = (key: string, propSchema: JsonSchema, isRequired: boolean) => {
    const value = values[key];
    const label = key;
    const description = propSchema.description;

    // Handle enum type (dropdown)
    if (propSchema.enum) {
      return (
        <div key={key} className="space-y-1">
          <label className="block text-sm font-medium">
            {label}
            {isRequired && <span className="text-red-500 ml-1">*</span>}
          </label>
          {description && <p className="text-xs text-zinc-500">{description}</p>}
          <select
            value={String(value ?? "")}
            onChange={(e) => handleChange(key, e.target.value)}
            required={isRequired}
            className="w-full px-3 py-2 rounded-md border bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700"
          >
            <option value="">선택하세요</option>
            {propSchema.enum.map((option) => (
              <option key={String(option)} value={String(option)}>
                {String(option)}
              </option>
            ))}
          </select>
        </div>
      );
    }

    // Handle boolean type
    if (propSchema.type === "boolean") {
      return (
        <div key={key} className="space-y-1">
          <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(value)}
              onChange={(e) => handleChange(key, e.target.checked)}
              className="w-4 h-4 rounded border-zinc-300 dark:border-zinc-700"
            />
            {label}
            {isRequired && <span className="text-red-500">*</span>}
          </label>
          {description && <p className="text-xs text-zinc-500 ml-6">{description}</p>}
        </div>
      );
    }

    // Handle number/integer type
    if (propSchema.type === "number" || propSchema.type === "integer") {
      return (
        <div key={key} className="space-y-1">
          <label className="block text-sm font-medium">
            {label}
            {isRequired && <span className="text-red-500 ml-1">*</span>}
          </label>
          {description && <p className="text-xs text-zinc-500">{description}</p>}
          <input
            type="number"
            value={String(value ?? "")}
            onChange={(e) => handleChange(key, e.target.value ? Number(e.target.value) : "")}
            required={isRequired}
            step={propSchema.type === "integer" ? 1 : "any"}
            className="w-full px-3 py-2 rounded-md border bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700"
          />
        </div>
      );
    }

    // Handle array type (JSON input)
    if (propSchema.type === "array") {
      return (
        <div key={key} className="space-y-1">
          <label className="block text-sm font-medium">
            {label}
            {isRequired && <span className="text-red-500 ml-1">*</span>}
          </label>
          {description && <p className="text-xs text-zinc-500">{description}</p>}
          <textarea
            value={typeof value === "string" ? value : JSON.stringify(value, null, 2)}
            onChange={(e) => {
              try {
                handleChange(key, JSON.parse(e.target.value));
              } catch {
                handleChange(key, e.target.value);
              }
            }}
            placeholder='["item1", "item2"]'
            rows={3}
            className="w-full px-3 py-2 rounded-md border bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 font-mono text-sm"
          />
        </div>
      );
    }

    // Handle object type (JSON input)
    if (propSchema.type === "object") {
      return (
        <div key={key} className="space-y-1">
          <label className="block text-sm font-medium">
            {label}
            {isRequired && <span className="text-red-500 ml-1">*</span>}
          </label>
          {description && <p className="text-xs text-zinc-500">{description}</p>}
          <textarea
            value={typeof value === "string" ? value : JSON.stringify(value, null, 2)}
            onChange={(e) => {
              try {
                handleChange(key, JSON.parse(e.target.value));
              } catch {
                handleChange(key, e.target.value);
              }
            }}
            placeholder='{"key": "value"}'
            rows={3}
            className="w-full px-3 py-2 rounded-md border bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 font-mono text-sm"
          />
        </div>
      );
    }

    // Default: string type (text input or textarea for long descriptions)
    return (
      <div key={key} className="space-y-1">
        <label className="block text-sm font-medium">
          {label}
          {isRequired && <span className="text-red-500 ml-1">*</span>}
        </label>
        {description && <p className="text-xs text-zinc-500">{description}</p>}
        <input
          type="text"
          value={String(value ?? "")}
          onChange={(e) => handleChange(key, e.target.value)}
          required={isRequired}
          className="w-full px-3 py-2 rounded-md border bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700"
        />
      </div>
    );
  };

  if (!schema.properties || Object.keys(schema.properties).length === 0) {
    return (
      <form onSubmit={handleSubmit}>
        <p className="text-sm text-zinc-500 mb-4">이 기능은 입력 파라미터가 필요하지 않습니다.</p>
        <button
          type="submit"
          disabled={isLoading}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
        >
          {isLoading ? "실행 중..." : submitLabel}
        </button>
      </form>
    );
  }

  const requiredFields = schema.required || [];

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {Object.entries(schema.properties).map(([key, propSchema]) =>
        renderField(key, propSchema, requiredFields.includes(key))
      )}
      <button
        type="submit"
        disabled={isLoading}
        className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
      >
        {isLoading ? "실행 중..." : submitLabel}
      </button>
    </form>
  );
}
