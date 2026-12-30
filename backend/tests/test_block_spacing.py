"""Boundary, alignment and round-trip tests for optional code block spacing."""

from __future__ import annotations

import codecs
from dataclasses import replace

import pytest

from app.services import block_spacing
from app.services.source_languages import BY_KEY
from app.services.source_style import Options, style_source

GAPS = Options(naming=False, formatting=False, comment_mode="keep", block_spacing=4, section_spacing=1)
AUTO = replace(GAPS, block_spacing="auto", section_spacing=0)
# Each fixture contains a file prefix, then two independently meaningful units.
UNITS = {
    "dart": ("", "int f() { return 1; }", "int g() { return 2; }"),
    "r": ("", "f <- function(x) { x + 1 }", "g <- function(x) { x + 2 }"),
    "zig": ("", "pub fn foo() u32 { return 1; }", "pub fn bar() u32 { return 2; }"),
    "d": ("", "int f() { return 1; }", "int g() { return 2; }"),
    "solidity": ("", "contract A {}", "contract B {}"),
    "fortran": ("", "subroutine first()\nend subroutine first", "subroutine second()\nend subroutine second"),
    "proto": ('syntax = "proto3";\n', "message A { int32 id = 1; }", "message B { string name = 1; }"),
    "terraform": ("", 'variable "a" {\n  default = 1\n}', 'variable "b" {\n  default = 2\n}'),
    "hcl": ("", 'job "a" {\n  count = 1\n}', 'job "b" {\n  count = 2\n}'),
    "apex": ("", "public class A {}", "public class B {}"),
    "gleam": ("", "pub fn add(a: Int) -> Int { a + 1 }", "pub fn sub(a: Int) -> Int { a - 1 }"),
    "odin": ("package a\n", "a :: proc() -> int { return 1 }", "b :: proc() -> int { return 2 }"),
    "ispc": ("", "int a() { return 1; }", "int b() { return 2; }"),
    "actionscript": ("", "function a():int {return 1;}", "function b():int {return 2;}"),
    "bicep": (
        "",
        "resource t1 'test/a@2020-12-01' = {\n name: 'a'\n}",
        "resource t2 'test/b@2020-12-01' = {\n name: 'b'\n}",
    ),
    "cairo": ("", "fn one() -> felt252 { 1 }", "fn two() -> felt252 { 2 }"),
    "hack": ("<?hh\n", "function one(): int { return 1; }", "function two(): int { return 2; }"),
    "hare": ("", "fn a() int = { return 1; };", "fn b() int = { return 2; };"),
    "squirrel": ("", "function a() {return 1;}", "function b() {return 2;}"),
    **dict.fromkeys(
        ("cpp", "c", "arduino", "cuda", "glsl", "hlsl"),
        ("", "int a() { return 1; }", "int b() { return 2; }"),
    ),
    "py": ("", "def a():\n    return 1", "def b():\n    return 2"),
    "starlark": ("", "def a():\n    return 1", "def b():\n    return 2"),
    "v": ("", "module first(); endmodule", "module second(); endmodule"),
    "java": ("", "class One {}", "class Two {}"),
    "javascript": ("", "const a = () => 1;", "export function b() { return a(); }"),
    "typescript": ("", "export const a = (): number => 1;", "const b = () => a();"),
    "tsx": ("", "export const A = () => <p>Hello</p>;", "export function B() { return <A/>; }"),
    "go": ("package demo\n", "func a() int { return 1 }", "func b() int { return 2 }"),
    "rust": ("", "fn a() -> i32 { 1 }", "#[inline]\nfn b() -> i32 { 2 }"),
    "csharp": ("", "class One {}", "class Two {}"),
    "kotlin": ("", "fun a() = 1", "fun b() = 2"),
    "swift": ("", "func a() -> Int { return 1 }", "func b() -> Int { return 2 }"),
    "php": ("<?php\n", "function a() { return 1; }", "function b() { return 2; }"),
    "ruby": ("", "def a\n  1\nend", "def b\n  2\nend"),
    "lua": ("", "function a()\n  return 1\nend", "function b()\n  return 2\nend"),
    "luau": ("", "function a()\n  return 1\nend", "function b()\n  return 2\nend"),
    "scala": ("", "object One {}", "object Two {}"),
    "matlab": ("", "function y = one()\ny = 1;\nend", "function y = two()\ny = 2;\nend"),
    "julia": ("", "function a()\n  1\nend", "function b()\n  2\nend"),
    "vhdl": (
        "",
        "entity first is end entity first;",
        "architecture rtl of first is begin end architecture rtl;",
    ),
    "wgsl": ("", "fn a() -> i32 { return 1; }", "fn b() -> i32 { return 2; }"),
    "gdscript": ("", "func a():\n    return 1", "func b():\n    return 2"),
    "css": ("", ".a { color: red; }", ".b { color: green; }"),
    "scss": ("", ".a { color: red; }", ".b { color: green; }"),
}


def test_spacing_capabilities_are_backed_by_fixtures():
    assert set(UNITS) == block_spacing.LANGUAGES
    for key, language in BY_KEY.items():
        assert language.public()["block_spacing"] == (key in UNITS)


@pytest.mark.parametrize("language", UNITS)
def test_gap_separates_siblings_once(language):
    prefix, left, right = UNITS[language]
    ext = BY_KEY[language].extensions[0]
    before = (prefix + left + "\n" + right + "\n").encode()
    result = style_source(before, ext, GAPS)
    assert not result.reason and not result.blank_skip, result
    assert result.data == (prefix + left + "\n" * 5 + right + "\n").encode()
    assert result.blank_runs == (((prefix + left).count("\n") + 2, 4),)
    assert not result.spacing and not result.removed_lines
    repeated = style_source(result.data, ext, GAPS)
    assert repeated.data == result.data and not repeated.blank_runs and not repeated.reason


def test_only_supplements_existing_intervals():
    first = b"def a(): pass\n  \n\t\n"
    rest = b"def b(): pass\n" + b"\n" * 9 + b"def c(): pass"
    result = style_source(first + rest, ".py", GAPS)
    assert result.data == first + b"\n\n" + rest
    assert result.blank_runs == ((4, 2),)
    assert style_source(first + rest, ".py", replace(GAPS, block_spacing=0)).data == first + rest


@pytest.mark.parametrize(
    "bom,codec",
    [
        (codecs.BOM_UTF8, "utf-8"),
        (codecs.BOM_UTF16_LE, "utf-16-le"),
        (codecs.BOM_UTF16_BE, "utf-16-be"),
        (b"", "gb18030"),
    ],
)
def test_preserves_windows_line_endings_bom_encoding_and_comments(bom, codec):
    head = "int first() { return 1; } // 保留尾注\r\n"
    tail = "/** 单位换算 */\r\nint second() { return 2; }"
    raw = bom + (head + tail).encode(codec)
    result = style_source(raw, ".cpp", GAPS)
    assert result.blank_runs == ((2, 4),)
    assert result.data == bom + (head + "\r\n" * 4 + tail).encode(codec)


@pytest.mark.parametrize(
    "ext,source",
    [
        (".py", "def f(): return 1\n# Duration\n@timer\n@trace\ndef g(): return 2\n"),
        (
            ".java",
            "class A {\n int f(){return 1;}\n /** Details */\n @Override\n public int hashCode(){return 2;}\n}\n",
        ),
        (".go", "package m\nfunc a() {}\n//go:noinline\nfunc b() {}\n"),
        (".jl", 'function a()\n  1\nend\n"""The public interface"""\nfunction b()\n  2\nend\n'),
        (".cs", "class A {\n int F(){return 1;}\n [Test]\n void Other(){}\n}\n"),
        (
            ".v",
            "module top(input clk);\nalways @(posedge clk) begin\n  q <= d;\nend\n// shared reset\nalways @* begin\n  d = 0;\nend\nendmodule\n",
        ),
    ],
)
def test_gap_goes_before_attached_documentation_and_attributes(ext, source):
    result = style_source(source.encode(), ext, GAPS)
    marker = next(line for line in source.splitlines() if line.lstrip().startswith(("#", "/", '"""', "[")))
    assert result.data == source.replace(marker, "\n\n\n\n" + marker).encode()


@pytest.mark.parametrize(
    "ext,overloads,following",
    [
        (
            ".ts",
            "export function foo(x: number): number;\nexport function foo(x: string): string;\nexport function foo(x: number | string) { return x; }",
            "function bar() {}",
        ),
        (
            ".py",
            "@overload\ndef parse(x: int) -> int: ...\n@overload\ndef parse(x: str) -> str: ...\ndef parse(x): return x",
            "def other(): pass",
        ),
    ],
)
def test_overload_group_stays_together(ext, overloads, following):
    result = style_source((overloads + "\n" + following).encode(), ext, GAPS)
    assert result.data == (overloads + "\n" * 5 + following).encode()


def test_control_structures_and_user_paragraphs_are_intact():
    start = "def work(xs):\n    z = 1\n    count = 0"
    loop = "    for x in xs:\n        if x:\n            z += x\n        else:\n            continue\n    else:\n        count += 1"
    cleanup = "    try:\n        log(z)\n    except Exception:\n        pass\n    finally:\n        close()"
    rest = "    count += 1\n    z += count"
    last = "    return z"
    before = ("\n".join((start, loop, cleanup, rest)) + "\n\n" + last).encode()
    result = style_source(before, ".py", replace(GAPS, section_spacing=2))
    assert result.data == "\n\n\n".join((start, loop, cleanup, rest, last)).encode()
    assert [count for _, count in result.blank_runs] == [2, 2, 2, 1]
    assert style_source(before, ".py", replace(GAPS, section_spacing=0)).data == before


def test_existing_separated_note_does_not_receive_two_gaps():
    before = b"def a(): pass\n# end of first\n\n\ndef b(): pass\n"
    result = style_source(before, ".py", GAPS)
    assert result.data == before.replace(b"\n\n\n", b"\n" * 5)
    assert result.blank_runs == ((5, 2),)


@pytest.mark.parametrize(
    "ext,source",
    [
        (".cpp", "int f() {return 1;} int g(){return 2;}\n"),
        (".cpp", "int f(){return 1;}\n#if READY\nint g(){return 2;}\n#endif\n"),
        (
            ".py",
            "payload = '''a\ndef fake(): pass\n\ndef fake2(): pass'''\nresult = [\n    x for x in payload\n    if x\n]\n",
        ),
        (
            ".js",
            "const a = \x60data\nfunction fake(){}\nfunction other(){}\x60;\nfoo(\n  [1,2],\n  [3,4]\n);\n",
        ),
        (".js", "/* header\nfunction foo() {}\nfunction bar() {}\n*/\nfunction run(){}\n"),
        (".v", "module m(input a, output b);\nassign b=a;\nassign c=b;\nendmodule\n"),
        (".cpp", "void f(){\n  do {\n    work();\n  } while(ready());\n}\n"),
        (
            ".java",
            "class A {\n void f(){\n  try {\n   run();\n  } catch(Exception x) {\n   stop();\n  } finally {\n   end();\n  }\n }\n}\n",
        ),
    ],
)
def test_never_splits_a_single_unit(ext, source):
    result = style_source(source.encode(), ext, GAPS)
    assert not result.reason and not result.blank_skip
    assert result.data == source.encode() and not result.blank_runs


@pytest.mark.parametrize(
    "ext,source",
    [
        (".cpp", "int first() {return __LINE__;}\nint second() {return 2;}\n"),
        (".py", "def a(): pass\ndef b(): return inspect.currentframe().f_lineno\n"),
        (".go", "package pkg\n//line a.go:25\nfunc a() {}\nfunc b() {}\n"),
        (".js", "function a() {}\nfunction b() {}\n//# sourceMappingURL=a.js.map\n"),
        (".rs", "fn a() {}\nfn b() -> u32 { line!() }\n"),
        (".cs", "class A {void F([CallerLineNumber] int n=0) {}}\nclass B {}\n"),
    ],
)
def test_avoid_changing_line_sensitive_code(ext, source):
    result = style_source(source.encode(), ext, GAPS)
    assert result.blank_skip == "line_sensitive"
    assert result.data == source.encode() and not result.blank_runs


def test_validation_rolls_back_only_the_spacing_pass(monkeypatch):
    before = b"def a(): return 1+2\ndef b(): return 3\n"

    def change_value(_root, data, *_args):
        return data.replace(b"return 3", b"return 4"), ((2, 2),)

    monkeypatch.setattr(block_spacing, "separate", change_value)
    result = style_source(before, ".py", replace(GAPS, formatting=True))
    assert result.data == before.replace(b"1+2", b"1 + 2")
    assert result.blank_skip == "validation" and not result.blank_runs
    assert not result.reason and result.spacing > 0


def test_cpp_range_for_is_a_section_not_a_function():
    head = b"int total(int (&xs)[3]) {\n    int value = 0;"
    loop = b"    for (int x : xs) {\n        value += x;\n    }"
    tail = b"    return value;\n}\n"
    result = style_source(b"\n".join((head, loop, tail)), ".cpp", replace(GAPS, section_spacing=2))
    assert result.data == b"\n\n\n".join((head, loop, tail))
    assert result.blank_runs == ((3, 2), (8, 2))


def test_dart_annotation_signature_and_body_stay_intact():
    left = b"class A {\n  int first() => 1;"
    right = b"  @override\n  int second()\n  {\n    return 2;\n  }\n}\n"
    result = style_source(left + b"\n" + right, ".dart", GAPS)
    assert result.data == left + b"\n" * 5 + right


def test_does_not_split_non_function_assignments_in_r():
    original = b"x <- 1\ny <- x + 2\nz <- 10\n"
    assert style_source(original, ".r", GAPS).data == original


@pytest.mark.parametrize("language", UNITS)
def test_auto_separates_independent_units_once_in_each_supported_language(language):
    prefix, left, right = UNITS[language]
    ext = BY_KEY[language].extensions[0]
    src = (prefix + left + "\n" + right + "\n").encode()
    result = style_source(src, ext, AUTO)
    assert len(result.blank_runs) == 1
    start, count = result.blank_runs[0]
    assert count in (4, 5) and start == (prefix + left).count("\n") + 2
    assert result.data == (prefix + left + "\n" * (count + 1) + right + "\n").encode()
    repeat = style_source(result.data, ext, AUTO)
    assert repeat.data == result.data and not repeat.blank_runs


def test_auto_separates_function_groups_and_entry_not_each_helper():
    groups = [
        "\n".join(f"def {stem}_{i}(): return {i}" for i in range(3))
        for stem in ("read", "parse", "fit", "plot", "save")
    ]
    entry = "# Application entry\n@trace\ndef main():\n    run()"
    source = "\n".join([*groups, entry]).encode()
    result = style_source(source, ".py", AUTO)
    assert result.data == (("\n" * 5).join(groups) + "\n" * 6 + entry).encode()
    assert [n for _, n in result.blank_runs] == [4, 4, 4, 4, 5]
    assert not style_source(result.data, ".py", AUTO).blank_runs


def test_auto_spreads_choices_over_a_long_file_without_creeping_on_repeated_edits():
    source = "".join(f"def f{i}(): return {i}\n" for i in range(60)).encode()
    result = style_source(source, ".py", AUTO)
    expected = source
    for index in [10, 20, 30, 40, 50]:
        expected = expected.replace(f"def f{index}(".encode(), b"\n" * 4 + f"def f{index}(".encode())
    assert result.data == expected and len(result.blank_runs) == 5
    assert style_source(expected, ".py", AUTO).data == expected


def test_auto_counts_existing_large_boundaries_and_leaves_larger_gaps():
    source = b"".join(
        (b"\r\n" * n + f"void f{i}() {{}}\r\n".encode())
        for i, n in enumerate([0, 0, 4, 0, 5, 0, 7, 0, 9, 0, 0, 0])
    )
    before_main = b"\r\n\r\n"
    main = b"int main() {return 0;}\r\n"
    result = style_source(source + before_main + main, ".cpp", AUTO)
    assert result.data == source + b"\r\n" * 5 + main
    assert [n for _, n in result.blank_runs] == [3]
    assert style_source(result.data, ".cpp", AUTO).data == result.data


def test_auto_limits_one_budget_across_classes_and_methods():
    source = "".join(
        f"class Class{i}:\n    def get(self): return {i}\n    def show(self): return self.get()\n"
        for i in range(6)
    ).encode()
    result = style_source(source, ".py", AUTO)
    assert result.data == source.replace(b"\nclass", b"\n" * 6 + b"class")
    assert len(result.blank_runs) == 5


def test_auto_keeps_loops_branches_plain_comments_and_ordinary_paragraphs_close():
    original = b"def work(xs):\n    total = 0\n\n    # Iterate\n    for n in xs:\n        total += n\n        # 2. intermediate result\n        show(n)\n    if total:\n        log(total)\n    return total\n"
    result = style_source(original, ".py", replace(AUTO, section_spacing=4))
    assert result.data == original and not result.blank_runs and not result.reason


def test_auto_falls_back_to_explicit_section_titles_in_single_script():
    groups = ["# 1. Read\nx = read()", "# 2. Compute\ny = process(x)", "# 3. Report\nwrite(y)"]
    result = style_source("\n".join(groups).encode(), ".py", AUTO)
    assert result.data == ("\n" * 5).join(groups).encode()


def test_auto_distinguishes_main_guard_and_protects_line_sensitive_sources():
    source = b"def work():\n    return 42\nif __name__ == '__main__':\n    print(work())\n"
    result = style_source(source, ".py", AUTO)
    assert result.blank_runs == ((3, 5),)
    sensitive = b"int a(){return __LINE__;}\nint b(){return 2;}"
    skipped = style_source(sensitive, ".cpp", AUTO)
    assert skipped.blank_skip == "line_sensitive" and skipped.data == sensitive
