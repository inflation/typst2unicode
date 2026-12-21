use std::cell::RefCell;

use serde_json::json;
use typst::diag::{FileError, FileResult};
use typst::foundations::{Bytes, Datetime, Duration};
use typst::syntax::{FileId, Source};
use typst::text::{Font, FontBook};
use typst::utils::LazyHash;
use typst::{Feature, Library, LibraryExt, World, compile};
use typst_html::HtmlDocument;
use typst_layout::PagedDocument;

struct Editor {
    library: LazyHash<Library>,
    book: LazyHash<FontBook>,
    font: Font,
    source: Source,
    input: Vec<u8>,
    output: Vec<u8>,
}
impl Editor {
    fn new() -> Self {
        let font = Font::new(
            Bytes::new(include_bytes!("public/NewCMMath-Regular.otf").as_slice()),
            0,
        )
        .unwrap();
        let library = Library::builder()
            .with_features([Feature::Html].into_iter().collect())
            .build();
        Self {
            library: LazyHash::new(library),
            book: LazyHash::new(FontBook::from_fonts([&font])),
            font,
            source: Source::new(Source::detached("").id(), String::new()),
            input: vec![],
            output: vec![],
        }
    }
    fn render(&self) -> serde_json::Value {
        let page = compile::<PagedDocument>(self);
        let doc = match page.output {
            Ok(doc) => doc,
            Err(errors) => return json!({"error":errors[0].message.to_string()}),
        };
        let html = compile::<HtmlDocument>(self)
            .output
            .ok()
            .and_then(|doc| typst_html::html(&doc, &Default::default()).ok());
        let svg = typst_svg::svg(&doc.pages()[0], &Default::default());
        json!({"html":html,"svg":svg})
    }
}
impl World for Editor {
    fn library(&self) -> &LazyHash<Library> {
        &self.library
    }
    fn book(&self) -> &LazyHash<FontBook> {
        &self.book
    }
    fn main(&self) -> FileId {
        self.source.id()
    }
    fn source(&self, id: FileId) -> FileResult<Source> {
        if id == self.main() {
            Ok(self.source.clone())
        } else {
            Err(FileError::AccessDenied)
        }
    }
    fn file(&self, _: FileId) -> FileResult<Bytes> {
        Err(FileError::AccessDenied)
    }
    fn font(&self, index: usize) -> Option<Font> {
        (index == 0).then(|| self.font.clone())
    }
    fn today(&self, _: Option<Duration>) -> Option<Datetime> {
        None
    }
}

// One instance per dedicated worker. Buffers stay owned by Rust and are
// valid until the next call, including when Wasm grows its linear memory.
thread_local! {static EDITOR:RefCell<Editor>=RefCell::new(Editor::new());}
#[unsafe(no_mangle)]
pub extern "C" fn input(len: usize) -> *mut u8 {
    EDITOR.with_borrow_mut(|e| {
        e.input.resize(len, 0);
        e.input.as_mut_ptr()
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn render() -> *const u8 {
    EDITOR.with_borrow_mut(|e| {
        e.source.replace(std::str::from_utf8(&e.input).unwrap());
        e.output = serde_json::to_vec(&e.render()).unwrap();
        comemo::evict(5);
        e.output.as_ptr()
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn output_len() -> usize {
    EDITOR.with_borrow(|e| e.output.len())
}
