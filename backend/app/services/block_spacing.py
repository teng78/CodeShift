"""Insert missing vertical space only between complete sibling declarations or statements."""

from __future__ import annotations

from typing import Literal

from tree_sitter import Node

from app.services.comment_context import COMMENT_NODES

# Only grammars with tested statement/declaration boundaries are offered in the UI.
LANGUAGES = frozenset(
    "cpp c py v java javascript typescript tsx go rust csharp kotlin swift "
    "php ruby lua luau scala matlab julia vhdl arduino cuda glsl hlsl wgsl gdscript "
    "starlark css scss dart r zig d solidity fortran proto terraform hcl apex gleam "
    "odin ispc actionscript bicep cairo hack hare squirrel".split()
)
MAX_BLOCK_LINES = 8
MAX_SECTION_LINES = 4
Runs = tuple[tuple[int, int], ...]
Kind = Literal["definition", "control", "assign", "other", "barrier"]

_SCOPES = frozenset(
    "block compound_statement class_body class_block declaration_list field_declaration_list "
    "statement_block statement_list statements function_body enum_body template_body "
    "module_declaration concurrent_statement_part seq_block interface_body "
    "contract_body braced_expression internal_procedures cairo_1_file declarations".split()
)
_DECLARATIONS = {
    "dart": {"function_body"},
    "solidity": {"contract_declaration", "library_declaration", "interface_declaration"},
    "fortran": {"program", "subroutine", "function", "module"},
    "proto": {"message", "enum", "service"},
    "terraform": {"block"},
    "hcl": {"block"},
    "gleam": {"function"},
    "odin": {"procedure_declaration"},
    "bicep": {"resource_declaration"},
}
_DEFINITIONS = frozenset(
    "function_definition function_declaration function_item method_definition method_declaration "
    "generator_function_declaration constructor_declaration destructor_declaration local_function_statement "
    "operator_declaration class_definition class_declaration abstract_class_declaration class_specifier "
    "struct_specifier union_specifier enum_specifier namespace_definition namespace_declaration "
    "interface_declaration record_declaration enum_declaration struct_declaration template_declaration "
    "decorated_definition module_declaration interface_item "
    "struct_item impl_item enum_item trait_item mod_item trait_declaration "
    "object_definition trait_definition method singleton_method design_unit process_statement "
    "rule_set keyframes_statement".split()
)
_CONTROL = frozenset(
    "if_statement for_statement for_in_statement enhanced_for_statement foreach_statement "
    "for_each_statement for_range_loop while_statement do_statement try_statement try_with_resources_statement "
    "switch_statement switch_expression expression_switch_statement type_switch_statement "
    "select_statement with_statement match_statement synchronized_statement if_expression "
    "for_expression match_expression loop_expression while_expression "
    "when_expression if unless case begin for while".split()
)
_BARRIERS = frozenset(
    "package_clause package_header package_declaration import_statement import_from_statement "
    "import_declaration import_directive using_directive use_declaration module_header "
    "module_ansi_header module_nonansi_header access_specifier visibility_modifier "
    "php_tag text_interpolation hash_bang_line shebang interpreter_directive "
    "else_clause elif_clause else_if_clause catch_clause except_clause finally_clause "
    "case_statement switch_case labeled_statement contains_statement syntax import_or_export "
    "library_name script_tag package_statement".split()
)
_PREFIXES = COMMENT_NODES | {
    "documentation_comment",
    "doc_comment",
    "decorator",
    "attribute_item",
    "attribute_list",
    "annotation",
    "attribute_instance",
}


def _declaration(node: Node) -> Node:
    if node.type == "export_statement":
        return node.child_by_field_name("declaration") or node
    if node.type == "decorated_definition":
        return node.child_by_field_name("definition") or node
    return node


def _same_binding(left: Node, right: Node, data: bytes) -> bool:
    """Keep overloads, implementations and matching property accessors together."""
    first = _declaration(left).child_by_field_name("name")
    second = _declaration(right).child_by_field_name("name")
    return bool(
        first
        and second
        and data[first.start_byte : first.end_byte] == data[second.start_byte : second.end_byte]
    )


def _kind(node: Node, lang: str) -> Kind:
    kind = node.type
    if kind in _BARRIERS or kind.startswith("preproc_") or kind.endswith("compiler_directive"):
        return "barrier"
    if kind in _DECLARATIONS.get(lang, ()):
        return "definition"
    if lang == "r" and kind == "binary_operator":
        rhs = node.child_by_field_name("rhs")
        if rhs and rhs.type == "function_definition":
            return "definition"
    if lang == "zig" and kind == "Decl" and any(child.type == "FnProto" for child in node.named_children):
        return "definition"
    if lang == "v" and kind == "module_or_generate_item":
        # Keep the module port list intact. The module items wrap both declarations and logic.
        child = node.named_child(0)
        if child and child.type in {
            "always_construct",
            "initial_construct",
            "final_construct",
            "module_instantiation",
        }:
            return "definition"
        if child and child.type == "continuous_assign":
            return "assign"
    if lang in {"javascript", "typescript", "tsx"}:
        node = _declaration(node)
        kind = node.type
        if kind in {"function_signature", "method_signature"}:
            return "definition"
        if kind in {"lexical_declaration", "variable_declaration"} and node.named_child_count == 1:
            binding = node.named_child(0)
            value = binding.child_by_field_name("value") if binding else None
            if value and value.type in {"arrow_function", "function_expression", "generator_function"}:
                return "definition"
    if lang == "go" and kind == "type_declaration":
        return "definition"
    if kind in _DEFINITIONS:
        return "definition"
    if kind == "expression_statement" and node.named_child_count == 1:
        expression = node.named_child(0)
        if expression:
            kind = expression.type
    if kind in _CONTROL and node.end_point.row > node.start_point.row:
        return "control"
    return "other"


def _missing(data: bytes, offset: int, target: int) -> int:
    """Count consecutive empty or whitespace-only lines immediately above the group."""
    end = offset - 1
    while end > 0 and target:
        start = data.rfind(b"\n", 0, end) + 1
        if data[start:end].strip(b" \t\r"):
            break
        target -= 1
        end = start - 1
    return target


def separate(
    root: Node, data: bytes, lang: str, blocks: int, sections: int, opaque: set[str]
) -> tuple[bytes, Runs]:
    """Return a new buffer and (first inserted output line, count) for every changed gap."""
    if not 0 <= blocks <= MAX_BLOCK_LINES or not 0 <= sections <= MAX_SECTION_LINES:
        raise ValueError("Invalid spacing")
    points: dict[int, tuple[int, int]] = {}
    stack = [root]
    while stack:
        scope = stack.pop()
        if (
            scope.type in opaque
            or scope.type in _PREFIXES
            or scope.type.startswith("preproc_")
            or scope.type.endswith("compiler_directive")
        ):
            continue
        children = scope.named_children
        stack.extend(child for child in children if child.named_child_count)
        hcl_body = lang in {"terraform", "hcl"} and scope.type == "body"
        if scope != root and scope.type not in _SCOPES and not hcl_body:
            continue
        previous: Node | None = None
        before: Kind = "barrier"
        prefix: Node | None = None
        comment_end = -1
        for node in children:
            if comment_end >= 0 and node.start_point.row > comment_end + 1:
                # A separated note can belong to the previous group. Count the gap after it.
                prefix = None
            comment_end = -1
            if (
                node.type in _PREFIXES
                or (lang == "julia" and node.type in {"string_literal", "prefixed_string_literal"})
                or (lang == "dart" and node.type in {"function_signature", "method_signature"})
            ):
                # A trailing comment belongs to the preceding statement. A comment
                # on its own line, an attribute or a decorator travels with the next one.
                if (
                    prefix is None
                    and not data[node.start_byte - node.start_point.column : node.start_byte].strip()
                ):
                    prefix = node
                if node.type in COMMENT_NODES:
                    comment_end = node.end_point.row - int(node.end_point.column == 0)
                continue
            kind = _kind(node, lang)
            anchor = prefix or node
            if lang == "zig" and prefix is None:
                modifier = node.prev_sibling
                if modifier and modifier.type == "pub":
                    anchor = modifier
            offset = anchor.start_byte - anchor.start_point.column
            target = 0
            if previous is not None and "barrier" not in (before, kind):
                if "definition" in (before, kind):
                    target = blocks
                    if (
                        before == kind
                        and lang in {"py", "javascript", "typescript", "tsx"}
                        and _same_binding(previous, node, data)
                    ):
                        target = 0
                elif "control" in (before, kind) or (before == "assign") != (kind == "assign"):
                    target = sections
                elif prefix and prefix.type in COMMENT_NODES and scope.type != "module_declaration":
                    target = sections
                elif (
                    sections > 1
                    and anchor.start_point.row > previous.end_point.row + 1
                    and not _missing(data, offset, 1)
                ):
                    # Preserve the author's grouping of straight-line code.
                    target = sections
            if (
                target
                and previous is not None
                and previous.end_byte <= offset
                and offset > 0
                and data[offset - 1] == 10
                and not data[offset : anchor.start_byte].strip(b" \t")
            ):
                add = _missing(data, offset, target)
                if add:
                    points[offset] = (anchor.start_point.row + 1, add)
            previous, before, prefix = node, kind, None
    if not points:
        return data, ()

    output = bytearray()
    start = shift = 0
    runs = []
    for offset, (line, count) in sorted(points.items()):
        output.extend(data[start:offset])
        newline = b"\r\n" if data[offset - 2 : offset] == b"\r\n" else b"\n"
        output.extend(newline * count)
        runs.append((line + shift, count))
        start = offset
        shift += count
    output.extend(data[start:])
    return bytes(output), tuple(runs)
