/* GTA VI JSAV v3 cheat-code unlock. Browser and Node, no uploads, no dependencies.
 * Bundled from the tested gta6-cheats-unlocker TypeScript module (jsonc-parser inlined).
 * Patches in place and pads with spaces, so block sizes and offsets never change.
 * Touches only the two cheat flag tables and the cheat group block; every other block
 * is proven byte-identical before any output is produced.
 * API: GTA6Cheats.inspect(bytes) -> {available, reason, flags, prerequisites, resets, alreadyApplied}
 *      GTA6Cheats.unlock(bytes)  -> new Uint8Array (throws on any inconsistency)
 */
var GTA6Cheats = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // entry.ts
  var entry_exports = {};
  __export(entry_exports, {
    inspectCheatUnlock: () => inspectCheatUnlock,
    unlockAllCheats: () => unlockAllCheats
  });

  // node_modules/jsonc-parser/lib/esm/impl/scanner.js
  function createScanner(text, ignoreTrivia = false) {
    const len = text.length;
    let pos = 0, value = "", tokenOffset = 0, token = 16, lineNumber = 0, lineStartOffset = 0, tokenLineStartOffset = 0, prevTokenLineStartOffset = 0, scanError = 0;
    function scanHexDigits(count, exact) {
      let digits = 0;
      let value2 = 0;
      while (digits < count || !exact) {
        let ch = text.charCodeAt(pos);
        if (ch >= 48 && ch <= 57) {
          value2 = value2 * 16 + ch - 48;
        } else if (ch >= 65 && ch <= 70) {
          value2 = value2 * 16 + ch - 65 + 10;
        } else if (ch >= 97 && ch <= 102) {
          value2 = value2 * 16 + ch - 97 + 10;
        } else {
          break;
        }
        pos++;
        digits++;
      }
      if (digits < count) {
        value2 = -1;
      }
      return value2;
    }
    function setPosition(newPosition) {
      pos = newPosition;
      value = "";
      tokenOffset = 0;
      token = 16;
      scanError = 0;
    }
    function scanNumber() {
      let start = pos;
      if (text.charCodeAt(pos) === 48) {
        pos++;
      } else {
        pos++;
        while (pos < text.length && isDigit(text.charCodeAt(pos))) {
          pos++;
        }
      }
      if (pos < text.length && text.charCodeAt(pos) === 46) {
        pos++;
        if (pos < text.length && isDigit(text.charCodeAt(pos))) {
          pos++;
          while (pos < text.length && isDigit(text.charCodeAt(pos))) {
            pos++;
          }
        } else {
          scanError = 3;
          return text.substring(start, pos);
        }
      }
      let end = pos;
      if (pos < text.length && (text.charCodeAt(pos) === 69 || text.charCodeAt(pos) === 101)) {
        pos++;
        if (pos < text.length && text.charCodeAt(pos) === 43 || text.charCodeAt(pos) === 45) {
          pos++;
        }
        if (pos < text.length && isDigit(text.charCodeAt(pos))) {
          pos++;
          while (pos < text.length && isDigit(text.charCodeAt(pos))) {
            pos++;
          }
          end = pos;
        } else {
          scanError = 3;
        }
      }
      return text.substring(start, end);
    }
    function scanString() {
      let result = "", start = pos;
      while (true) {
        if (pos >= len) {
          result += text.substring(start, pos);
          scanError = 2;
          break;
        }
        const ch = text.charCodeAt(pos);
        if (ch === 34) {
          result += text.substring(start, pos);
          pos++;
          break;
        }
        if (ch === 92) {
          result += text.substring(start, pos);
          pos++;
          if (pos >= len) {
            scanError = 2;
            break;
          }
          const ch2 = text.charCodeAt(pos++);
          switch (ch2) {
            case 34:
              result += '"';
              break;
            case 92:
              result += "\\";
              break;
            case 47:
              result += "/";
              break;
            case 98:
              result += "\b";
              break;
            case 102:
              result += "\f";
              break;
            case 110:
              result += "\n";
              break;
            case 114:
              result += "\r";
              break;
            case 116:
              result += "	";
              break;
            case 117:
              const ch3 = scanHexDigits(4, true);
              if (ch3 >= 0) {
                result += String.fromCharCode(ch3);
              } else {
                scanError = 4;
              }
              break;
            default:
              scanError = 5;
          }
          start = pos;
          continue;
        }
        if (ch >= 0 && ch <= 31) {
          if (isLineBreak(ch)) {
            result += text.substring(start, pos);
            scanError = 2;
            break;
          } else {
            scanError = 6;
          }
        }
        pos++;
      }
      return result;
    }
    function scanNext() {
      value = "";
      scanError = 0;
      tokenOffset = pos;
      lineStartOffset = lineNumber;
      prevTokenLineStartOffset = tokenLineStartOffset;
      if (pos >= len) {
        tokenOffset = len;
        return token = 17;
      }
      let code = text.charCodeAt(pos);
      if (isWhiteSpace(code)) {
        do {
          pos++;
          value += String.fromCharCode(code);
          code = text.charCodeAt(pos);
        } while (isWhiteSpace(code));
        return token = 15;
      }
      if (isLineBreak(code)) {
        pos++;
        value += String.fromCharCode(code);
        if (code === 13 && text.charCodeAt(pos) === 10) {
          pos++;
          value += "\n";
        }
        lineNumber++;
        tokenLineStartOffset = pos;
        return token = 14;
      }
      switch (code) {
        // tokens: []{}:,
        case 123:
          pos++;
          return token = 1;
        case 125:
          pos++;
          return token = 2;
        case 91:
          pos++;
          return token = 3;
        case 93:
          pos++;
          return token = 4;
        case 58:
          pos++;
          return token = 6;
        case 44:
          pos++;
          return token = 5;
        // strings
        case 34:
          pos++;
          value = scanString();
          return token = 10;
        // comments
        case 47:
          const start = pos - 1;
          if (text.charCodeAt(pos + 1) === 47) {
            pos += 2;
            while (pos < len) {
              if (isLineBreak(text.charCodeAt(pos))) {
                break;
              }
              pos++;
            }
            value = text.substring(start, pos);
            return token = 12;
          }
          if (text.charCodeAt(pos + 1) === 42) {
            pos += 2;
            const safeLength = len - 1;
            let commentClosed = false;
            while (pos < safeLength) {
              const ch = text.charCodeAt(pos);
              if (ch === 42 && text.charCodeAt(pos + 1) === 47) {
                pos += 2;
                commentClosed = true;
                break;
              }
              pos++;
              if (isLineBreak(ch)) {
                if (ch === 13 && text.charCodeAt(pos) === 10) {
                  pos++;
                }
                lineNumber++;
                tokenLineStartOffset = pos;
              }
            }
            if (!commentClosed) {
              pos++;
              scanError = 1;
            }
            value = text.substring(start, pos);
            return token = 13;
          }
          value += String.fromCharCode(code);
          pos++;
          return token = 16;
        // numbers
        case 45:
          value += String.fromCharCode(code);
          pos++;
          if (pos === len || !isDigit(text.charCodeAt(pos))) {
            return token = 16;
          }
        // found a minus, followed by a number so
        // we fall through to proceed with scanning
        // numbers
        case 48:
        case 49:
        case 50:
        case 51:
        case 52:
        case 53:
        case 54:
        case 55:
        case 56:
        case 57:
          value += scanNumber();
          return token = 11;
        // literals and unknown symbols
        default:
          while (pos < len && isUnknownContentCharacter(code)) {
            pos++;
            code = text.charCodeAt(pos);
          }
          if (tokenOffset !== pos) {
            value = text.substring(tokenOffset, pos);
            switch (value) {
              case "true":
                return token = 8;
              case "false":
                return token = 9;
              case "null":
                return token = 7;
            }
            return token = 16;
          }
          value += String.fromCharCode(code);
          pos++;
          return token = 16;
      }
    }
    function isUnknownContentCharacter(code) {
      if (isWhiteSpace(code) || isLineBreak(code)) {
        return false;
      }
      switch (code) {
        case 125:
        case 93:
        case 123:
        case 91:
        case 34:
        case 58:
        case 44:
        case 47:
          return false;
      }
      return true;
    }
    function scanNextNonTrivia() {
      let result;
      do {
        result = scanNext();
      } while (result >= 12 && result <= 15);
      return result;
    }
    return {
      setPosition,
      getPosition: () => pos,
      scan: ignoreTrivia ? scanNextNonTrivia : scanNext,
      getToken: () => token,
      getTokenValue: () => value,
      getTokenOffset: () => tokenOffset,
      getTokenLength: () => pos - tokenOffset,
      getTokenStartLine: () => lineStartOffset,
      getTokenStartCharacter: () => tokenOffset - prevTokenLineStartOffset,
      getTokenError: () => scanError
    };
  }
  function isWhiteSpace(ch) {
    return ch === 32 || ch === 9;
  }
  function isLineBreak(ch) {
    return ch === 10 || ch === 13;
  }
  function isDigit(ch) {
    return ch >= 48 && ch <= 57;
  }
  var CharacterCodes;
  (function(CharacterCodes2) {
    CharacterCodes2[CharacterCodes2["lineFeed"] = 10] = "lineFeed";
    CharacterCodes2[CharacterCodes2["carriageReturn"] = 13] = "carriageReturn";
    CharacterCodes2[CharacterCodes2["space"] = 32] = "space";
    CharacterCodes2[CharacterCodes2["_0"] = 48] = "_0";
    CharacterCodes2[CharacterCodes2["_1"] = 49] = "_1";
    CharacterCodes2[CharacterCodes2["_2"] = 50] = "_2";
    CharacterCodes2[CharacterCodes2["_3"] = 51] = "_3";
    CharacterCodes2[CharacterCodes2["_4"] = 52] = "_4";
    CharacterCodes2[CharacterCodes2["_5"] = 53] = "_5";
    CharacterCodes2[CharacterCodes2["_6"] = 54] = "_6";
    CharacterCodes2[CharacterCodes2["_7"] = 55] = "_7";
    CharacterCodes2[CharacterCodes2["_8"] = 56] = "_8";
    CharacterCodes2[CharacterCodes2["_9"] = 57] = "_9";
    CharacterCodes2[CharacterCodes2["a"] = 97] = "a";
    CharacterCodes2[CharacterCodes2["b"] = 98] = "b";
    CharacterCodes2[CharacterCodes2["c"] = 99] = "c";
    CharacterCodes2[CharacterCodes2["d"] = 100] = "d";
    CharacterCodes2[CharacterCodes2["e"] = 101] = "e";
    CharacterCodes2[CharacterCodes2["f"] = 102] = "f";
    CharacterCodes2[CharacterCodes2["g"] = 103] = "g";
    CharacterCodes2[CharacterCodes2["h"] = 104] = "h";
    CharacterCodes2[CharacterCodes2["i"] = 105] = "i";
    CharacterCodes2[CharacterCodes2["j"] = 106] = "j";
    CharacterCodes2[CharacterCodes2["k"] = 107] = "k";
    CharacterCodes2[CharacterCodes2["l"] = 108] = "l";
    CharacterCodes2[CharacterCodes2["m"] = 109] = "m";
    CharacterCodes2[CharacterCodes2["n"] = 110] = "n";
    CharacterCodes2[CharacterCodes2["o"] = 111] = "o";
    CharacterCodes2[CharacterCodes2["p"] = 112] = "p";
    CharacterCodes2[CharacterCodes2["q"] = 113] = "q";
    CharacterCodes2[CharacterCodes2["r"] = 114] = "r";
    CharacterCodes2[CharacterCodes2["s"] = 115] = "s";
    CharacterCodes2[CharacterCodes2["t"] = 116] = "t";
    CharacterCodes2[CharacterCodes2["u"] = 117] = "u";
    CharacterCodes2[CharacterCodes2["v"] = 118] = "v";
    CharacterCodes2[CharacterCodes2["w"] = 119] = "w";
    CharacterCodes2[CharacterCodes2["x"] = 120] = "x";
    CharacterCodes2[CharacterCodes2["y"] = 121] = "y";
    CharacterCodes2[CharacterCodes2["z"] = 122] = "z";
    CharacterCodes2[CharacterCodes2["A"] = 65] = "A";
    CharacterCodes2[CharacterCodes2["B"] = 66] = "B";
    CharacterCodes2[CharacterCodes2["C"] = 67] = "C";
    CharacterCodes2[CharacterCodes2["D"] = 68] = "D";
    CharacterCodes2[CharacterCodes2["E"] = 69] = "E";
    CharacterCodes2[CharacterCodes2["F"] = 70] = "F";
    CharacterCodes2[CharacterCodes2["G"] = 71] = "G";
    CharacterCodes2[CharacterCodes2["H"] = 72] = "H";
    CharacterCodes2[CharacterCodes2["I"] = 73] = "I";
    CharacterCodes2[CharacterCodes2["J"] = 74] = "J";
    CharacterCodes2[CharacterCodes2["K"] = 75] = "K";
    CharacterCodes2[CharacterCodes2["L"] = 76] = "L";
    CharacterCodes2[CharacterCodes2["M"] = 77] = "M";
    CharacterCodes2[CharacterCodes2["N"] = 78] = "N";
    CharacterCodes2[CharacterCodes2["O"] = 79] = "O";
    CharacterCodes2[CharacterCodes2["P"] = 80] = "P";
    CharacterCodes2[CharacterCodes2["Q"] = 81] = "Q";
    CharacterCodes2[CharacterCodes2["R"] = 82] = "R";
    CharacterCodes2[CharacterCodes2["S"] = 83] = "S";
    CharacterCodes2[CharacterCodes2["T"] = 84] = "T";
    CharacterCodes2[CharacterCodes2["U"] = 85] = "U";
    CharacterCodes2[CharacterCodes2["V"] = 86] = "V";
    CharacterCodes2[CharacterCodes2["W"] = 87] = "W";
    CharacterCodes2[CharacterCodes2["X"] = 88] = "X";
    CharacterCodes2[CharacterCodes2["Y"] = 89] = "Y";
    CharacterCodes2[CharacterCodes2["Z"] = 90] = "Z";
    CharacterCodes2[CharacterCodes2["asterisk"] = 42] = "asterisk";
    CharacterCodes2[CharacterCodes2["backslash"] = 92] = "backslash";
    CharacterCodes2[CharacterCodes2["closeBrace"] = 125] = "closeBrace";
    CharacterCodes2[CharacterCodes2["closeBracket"] = 93] = "closeBracket";
    CharacterCodes2[CharacterCodes2["colon"] = 58] = "colon";
    CharacterCodes2[CharacterCodes2["comma"] = 44] = "comma";
    CharacterCodes2[CharacterCodes2["dot"] = 46] = "dot";
    CharacterCodes2[CharacterCodes2["doubleQuote"] = 34] = "doubleQuote";
    CharacterCodes2[CharacterCodes2["minus"] = 45] = "minus";
    CharacterCodes2[CharacterCodes2["openBrace"] = 123] = "openBrace";
    CharacterCodes2[CharacterCodes2["openBracket"] = 91] = "openBracket";
    CharacterCodes2[CharacterCodes2["plus"] = 43] = "plus";
    CharacterCodes2[CharacterCodes2["slash"] = 47] = "slash";
    CharacterCodes2[CharacterCodes2["formFeed"] = 12] = "formFeed";
    CharacterCodes2[CharacterCodes2["tab"] = 9] = "tab";
  })(CharacterCodes || (CharacterCodes = {}));

  // node_modules/jsonc-parser/lib/esm/impl/string-intern.js
  var cachedSpaces = new Array(20).fill(0).map((_, index) => {
    return " ".repeat(index);
  });
  var maxCachedValues = 200;
  var cachedBreakLinesWithSpaces = {
    " ": {
      "\n": new Array(maxCachedValues).fill(0).map((_, index) => {
        return "\n" + " ".repeat(index);
      }),
      "\r": new Array(maxCachedValues).fill(0).map((_, index) => {
        return "\r" + " ".repeat(index);
      }),
      "\r\n": new Array(maxCachedValues).fill(0).map((_, index) => {
        return "\r\n" + " ".repeat(index);
      })
    },
    "	": {
      "\n": new Array(maxCachedValues).fill(0).map((_, index) => {
        return "\n" + "	".repeat(index);
      }),
      "\r": new Array(maxCachedValues).fill(0).map((_, index) => {
        return "\r" + "	".repeat(index);
      }),
      "\r\n": new Array(maxCachedValues).fill(0).map((_, index) => {
        return "\r\n" + "	".repeat(index);
      })
    }
  };

  // node_modules/jsonc-parser/lib/esm/impl/parser.js
  var ParseOptions;
  (function(ParseOptions2) {
    ParseOptions2.DEFAULT = {
      allowTrailingComma: false
    };
  })(ParseOptions || (ParseOptions = {}));
  function parseTree(text, errors = [], options = ParseOptions.DEFAULT) {
    let currentParent = { type: "array", offset: -1, length: -1, children: [], parent: void 0 };
    function ensurePropertyComplete(endOffset) {
      if (currentParent.type === "property") {
        currentParent.length = endOffset - currentParent.offset;
        currentParent = currentParent.parent;
      }
    }
    function onValue(valueNode) {
      currentParent.children.push(valueNode);
      return valueNode;
    }
    const visitor = {
      onObjectBegin: (offset) => {
        currentParent = onValue({ type: "object", offset, length: -1, parent: currentParent, children: [] });
      },
      onObjectProperty: (name, offset, length) => {
        currentParent = onValue({ type: "property", offset, length: -1, parent: currentParent, children: [] });
        currentParent.children.push({ type: "string", value: name, offset, length, parent: currentParent });
      },
      onObjectEnd: (offset, length) => {
        ensurePropertyComplete(offset + length);
        currentParent.length = offset + length - currentParent.offset;
        currentParent = currentParent.parent;
        ensurePropertyComplete(offset + length);
      },
      onArrayBegin: (offset, length) => {
        currentParent = onValue({ type: "array", offset, length: -1, parent: currentParent, children: [] });
      },
      onArrayEnd: (offset, length) => {
        currentParent.length = offset + length - currentParent.offset;
        currentParent = currentParent.parent;
        ensurePropertyComplete(offset + length);
      },
      onLiteralValue: (value, offset, length) => {
        onValue({ type: getNodeType(value), offset, length, parent: currentParent, value });
        ensurePropertyComplete(offset + length);
      },
      onSeparator: (sep, offset, length) => {
        if (currentParent.type === "property") {
          if (sep === ":") {
            currentParent.colonOffset = offset;
          } else if (sep === ",") {
            ensurePropertyComplete(offset);
          }
        }
      },
      onError: (error, offset, length) => {
        errors.push({ error, offset, length });
      }
    };
    visit(text, visitor, options);
    const result = currentParent.children[0];
    if (result) {
      delete result.parent;
    }
    return result;
  }
  function findNodeAtLocation(root, path) {
    if (!root) {
      return void 0;
    }
    let node = root;
    for (let segment of path) {
      if (typeof segment === "string") {
        if (node.type !== "object" || !Array.isArray(node.children)) {
          return void 0;
        }
        let found = false;
        for (const propertyNode of node.children) {
          if (Array.isArray(propertyNode.children) && propertyNode.children[0].value === segment && propertyNode.children.length === 2) {
            node = propertyNode.children[1];
            found = true;
            break;
          }
        }
        if (!found) {
          return void 0;
        }
      } else {
        const index = segment;
        if (node.type !== "array" || index < 0 || !Array.isArray(node.children) || index >= node.children.length) {
          return void 0;
        }
        node = node.children[index];
      }
    }
    return node;
  }
  function getNodeValue(node) {
    switch (node.type) {
      case "array":
        return node.children.map(getNodeValue);
      case "object":
        const obj = /* @__PURE__ */ Object.create(null);
        for (let prop of node.children) {
          const valueNode = prop.children[1];
          if (valueNode) {
            obj[prop.children[0].value] = getNodeValue(valueNode);
          }
        }
        return obj;
      case "null":
      case "string":
      case "number":
      case "boolean":
        return node.value;
      default:
        return void 0;
    }
  }
  function visit(text, visitor, options = ParseOptions.DEFAULT) {
    const _scanner = createScanner(text, false);
    const _jsonPath = [];
    let suppressedCallbacks = 0;
    function toNoArgVisit(visitFunction) {
      return visitFunction ? () => suppressedCallbacks === 0 && visitFunction(_scanner.getTokenOffset(), _scanner.getTokenLength(), _scanner.getTokenStartLine(), _scanner.getTokenStartCharacter()) : () => true;
    }
    function toOneArgVisit(visitFunction) {
      return visitFunction ? (arg) => suppressedCallbacks === 0 && visitFunction(arg, _scanner.getTokenOffset(), _scanner.getTokenLength(), _scanner.getTokenStartLine(), _scanner.getTokenStartCharacter()) : () => true;
    }
    function toOneArgVisitWithPath(visitFunction) {
      return visitFunction ? (arg) => suppressedCallbacks === 0 && visitFunction(arg, _scanner.getTokenOffset(), _scanner.getTokenLength(), _scanner.getTokenStartLine(), _scanner.getTokenStartCharacter(), () => _jsonPath.slice()) : () => true;
    }
    function toBeginVisit(visitFunction) {
      return visitFunction ? () => {
        if (suppressedCallbacks > 0) {
          suppressedCallbacks++;
        } else {
          let cbReturn = visitFunction(_scanner.getTokenOffset(), _scanner.getTokenLength(), _scanner.getTokenStartLine(), _scanner.getTokenStartCharacter(), () => _jsonPath.slice());
          if (cbReturn === false) {
            suppressedCallbacks = 1;
          }
        }
      } : () => true;
    }
    function toEndVisit(visitFunction) {
      return visitFunction ? () => {
        if (suppressedCallbacks > 0) {
          suppressedCallbacks--;
        }
        if (suppressedCallbacks === 0) {
          visitFunction(_scanner.getTokenOffset(), _scanner.getTokenLength(), _scanner.getTokenStartLine(), _scanner.getTokenStartCharacter());
        }
      } : () => true;
    }
    const onObjectBegin = toBeginVisit(visitor.onObjectBegin), onObjectProperty = toOneArgVisitWithPath(visitor.onObjectProperty), onObjectEnd = toEndVisit(visitor.onObjectEnd), onArrayBegin = toBeginVisit(visitor.onArrayBegin), onArrayEnd = toEndVisit(visitor.onArrayEnd), onLiteralValue = toOneArgVisitWithPath(visitor.onLiteralValue), onSeparator = toOneArgVisit(visitor.onSeparator), onComment = toNoArgVisit(visitor.onComment), onError = toOneArgVisit(visitor.onError);
    const disallowComments = options && options.disallowComments;
    const allowTrailingComma = options && options.allowTrailingComma;
    function scanNext() {
      while (true) {
        const token = _scanner.scan();
        switch (_scanner.getTokenError()) {
          case 4:
            handleError(
              14
              /* ParseErrorCode.InvalidUnicode */
            );
            break;
          case 5:
            handleError(
              15
              /* ParseErrorCode.InvalidEscapeCharacter */
            );
            break;
          case 3:
            handleError(
              13
              /* ParseErrorCode.UnexpectedEndOfNumber */
            );
            break;
          case 1:
            if (!disallowComments) {
              handleError(
                11
                /* ParseErrorCode.UnexpectedEndOfComment */
              );
            }
            break;
          case 2:
            handleError(
              12
              /* ParseErrorCode.UnexpectedEndOfString */
            );
            break;
          case 6:
            handleError(
              16
              /* ParseErrorCode.InvalidCharacter */
            );
            break;
        }
        switch (token) {
          case 12:
          case 13:
            if (disallowComments) {
              handleError(
                10
                /* ParseErrorCode.InvalidCommentToken */
              );
            } else {
              onComment();
            }
            break;
          case 16:
            handleError(
              1
              /* ParseErrorCode.InvalidSymbol */
            );
            break;
          case 15:
          case 14:
            break;
          default:
            return token;
        }
      }
    }
    function handleError(error, skipUntilAfter = [], skipUntil = []) {
      onError(error);
      if (skipUntilAfter.length + skipUntil.length > 0) {
        let token = _scanner.getToken();
        while (token !== 17) {
          if (skipUntilAfter.indexOf(token) !== -1) {
            scanNext();
            break;
          } else if (skipUntil.indexOf(token) !== -1) {
            break;
          }
          token = scanNext();
        }
      }
    }
    function parseString(isValue) {
      const value = _scanner.getTokenValue();
      if (isValue) {
        onLiteralValue(value);
      } else {
        onObjectProperty(value);
        _jsonPath.push(value);
      }
      scanNext();
      return true;
    }
    function parseLiteral() {
      switch (_scanner.getToken()) {
        case 11:
          const tokenValue = _scanner.getTokenValue();
          let value = Number(tokenValue);
          if (isNaN(value)) {
            handleError(
              2
              /* ParseErrorCode.InvalidNumberFormat */
            );
            value = 0;
          }
          onLiteralValue(value);
          break;
        case 7:
          onLiteralValue(null);
          break;
        case 8:
          onLiteralValue(true);
          break;
        case 9:
          onLiteralValue(false);
          break;
        default:
          return false;
      }
      scanNext();
      return true;
    }
    function parseProperty() {
      if (_scanner.getToken() !== 10) {
        handleError(3, [], [
          2,
          5
          /* SyntaxKind.CommaToken */
        ]);
        return false;
      }
      parseString(false);
      if (_scanner.getToken() === 6) {
        onSeparator(":");
        scanNext();
        if (!parseValue()) {
          handleError(4, [], [
            2,
            5
            /* SyntaxKind.CommaToken */
          ]);
        }
      } else {
        handleError(5, [], [
          2,
          5
          /* SyntaxKind.CommaToken */
        ]);
      }
      _jsonPath.pop();
      return true;
    }
    function parseObject() {
      onObjectBegin();
      scanNext();
      let needsComma = false;
      while (_scanner.getToken() !== 2 && _scanner.getToken() !== 17) {
        if (_scanner.getToken() === 5) {
          if (!needsComma) {
            handleError(4, [], []);
          }
          onSeparator(",");
          scanNext();
          if (_scanner.getToken() === 2 && allowTrailingComma) {
            break;
          }
        } else if (needsComma) {
          handleError(6, [], []);
        }
        if (!parseProperty()) {
          handleError(4, [], [
            2,
            5
            /* SyntaxKind.CommaToken */
          ]);
        }
        needsComma = true;
      }
      onObjectEnd();
      if (_scanner.getToken() !== 2) {
        handleError(7, [
          2
          /* SyntaxKind.CloseBraceToken */
        ], []);
      } else {
        scanNext();
      }
      return true;
    }
    function parseArray() {
      onArrayBegin();
      scanNext();
      let isFirstElement = true;
      let needsComma = false;
      while (_scanner.getToken() !== 4 && _scanner.getToken() !== 17) {
        if (_scanner.getToken() === 5) {
          if (!needsComma) {
            handleError(4, [], []);
          }
          onSeparator(",");
          scanNext();
          if (_scanner.getToken() === 4 && allowTrailingComma) {
            break;
          }
        } else if (needsComma) {
          handleError(6, [], []);
        }
        if (isFirstElement) {
          _jsonPath.push(0);
          isFirstElement = false;
        } else {
          _jsonPath[_jsonPath.length - 1]++;
        }
        if (!parseValue()) {
          handleError(4, [], [
            4,
            5
            /* SyntaxKind.CommaToken */
          ]);
        }
        needsComma = true;
      }
      onArrayEnd();
      if (!isFirstElement) {
        _jsonPath.pop();
      }
      if (_scanner.getToken() !== 4) {
        handleError(8, [
          4
          /* SyntaxKind.CloseBracketToken */
        ], []);
      } else {
        scanNext();
      }
      return true;
    }
    function parseValue() {
      switch (_scanner.getToken()) {
        case 3:
          return parseArray();
        case 1:
          return parseObject();
        case 10:
          return parseString(true);
        default:
          return parseLiteral();
      }
    }
    scanNext();
    if (_scanner.getToken() === 17) {
      if (options.allowEmptyContent) {
        return true;
      }
      handleError(4, [], []);
      return false;
    }
    if (!parseValue()) {
      handleError(4, [], []);
      return false;
    }
    if (_scanner.getToken() !== 17) {
      handleError(9, [], []);
    }
    return true;
  }
  function getNodeType(value) {
    switch (typeof value) {
      case "boolean":
        return "boolean";
      case "number":
        return "number";
      case "string":
        return "string";
      case "object": {
        if (!value) {
          return "null";
        } else if (Array.isArray(value)) {
          return "array";
        }
        return "object";
      }
      default:
        return "null";
    }
  }

  // node_modules/jsonc-parser/lib/esm/main.js
  var ScanError;
  (function(ScanError2) {
    ScanError2[ScanError2["None"] = 0] = "None";
    ScanError2[ScanError2["UnexpectedEndOfComment"] = 1] = "UnexpectedEndOfComment";
    ScanError2[ScanError2["UnexpectedEndOfString"] = 2] = "UnexpectedEndOfString";
    ScanError2[ScanError2["UnexpectedEndOfNumber"] = 3] = "UnexpectedEndOfNumber";
    ScanError2[ScanError2["InvalidUnicode"] = 4] = "InvalidUnicode";
    ScanError2[ScanError2["InvalidEscapeCharacter"] = 5] = "InvalidEscapeCharacter";
    ScanError2[ScanError2["InvalidCharacter"] = 6] = "InvalidCharacter";
  })(ScanError || (ScanError = {}));
  var SyntaxKind;
  (function(SyntaxKind2) {
    SyntaxKind2[SyntaxKind2["OpenBraceToken"] = 1] = "OpenBraceToken";
    SyntaxKind2[SyntaxKind2["CloseBraceToken"] = 2] = "CloseBraceToken";
    SyntaxKind2[SyntaxKind2["OpenBracketToken"] = 3] = "OpenBracketToken";
    SyntaxKind2[SyntaxKind2["CloseBracketToken"] = 4] = "CloseBracketToken";
    SyntaxKind2[SyntaxKind2["CommaToken"] = 5] = "CommaToken";
    SyntaxKind2[SyntaxKind2["ColonToken"] = 6] = "ColonToken";
    SyntaxKind2[SyntaxKind2["NullKeyword"] = 7] = "NullKeyword";
    SyntaxKind2[SyntaxKind2["TrueKeyword"] = 8] = "TrueKeyword";
    SyntaxKind2[SyntaxKind2["FalseKeyword"] = 9] = "FalseKeyword";
    SyntaxKind2[SyntaxKind2["StringLiteral"] = 10] = "StringLiteral";
    SyntaxKind2[SyntaxKind2["NumericLiteral"] = 11] = "NumericLiteral";
    SyntaxKind2[SyntaxKind2["LineCommentTrivia"] = 12] = "LineCommentTrivia";
    SyntaxKind2[SyntaxKind2["BlockCommentTrivia"] = 13] = "BlockCommentTrivia";
    SyntaxKind2[SyntaxKind2["LineBreakTrivia"] = 14] = "LineBreakTrivia";
    SyntaxKind2[SyntaxKind2["Trivia"] = 15] = "Trivia";
    SyntaxKind2[SyntaxKind2["Unknown"] = 16] = "Unknown";
    SyntaxKind2[SyntaxKind2["EOF"] = 17] = "EOF";
  })(SyntaxKind || (SyntaxKind = {}));
  var parseTree2 = parseTree;
  var findNodeAtLocation2 = findNodeAtLocation;
  var getNodeValue2 = getNodeValue;
  var ParseErrorCode;
  (function(ParseErrorCode2) {
    ParseErrorCode2[ParseErrorCode2["InvalidSymbol"] = 1] = "InvalidSymbol";
    ParseErrorCode2[ParseErrorCode2["InvalidNumberFormat"] = 2] = "InvalidNumberFormat";
    ParseErrorCode2[ParseErrorCode2["PropertyNameExpected"] = 3] = "PropertyNameExpected";
    ParseErrorCode2[ParseErrorCode2["ValueExpected"] = 4] = "ValueExpected";
    ParseErrorCode2[ParseErrorCode2["ColonExpected"] = 5] = "ColonExpected";
    ParseErrorCode2[ParseErrorCode2["CommaExpected"] = 6] = "CommaExpected";
    ParseErrorCode2[ParseErrorCode2["CloseBraceExpected"] = 7] = "CloseBraceExpected";
    ParseErrorCode2[ParseErrorCode2["CloseBracketExpected"] = 8] = "CloseBracketExpected";
    ParseErrorCode2[ParseErrorCode2["EndOfFileExpected"] = 9] = "EndOfFileExpected";
    ParseErrorCode2[ParseErrorCode2["InvalidCommentToken"] = 10] = "InvalidCommentToken";
    ParseErrorCode2[ParseErrorCode2["UnexpectedEndOfComment"] = 11] = "UnexpectedEndOfComment";
    ParseErrorCode2[ParseErrorCode2["UnexpectedEndOfString"] = 12] = "UnexpectedEndOfString";
    ParseErrorCode2[ParseErrorCode2["UnexpectedEndOfNumber"] = 13] = "UnexpectedEndOfNumber";
    ParseErrorCode2[ParseErrorCode2["InvalidUnicode"] = 14] = "InvalidUnicode";
    ParseErrorCode2[ParseErrorCode2["InvalidEscapeCharacter"] = 15] = "InvalidEscapeCharacter";
    ParseErrorCode2[ParseErrorCode2["InvalidCharacter"] = 16] = "InvalidCharacter";
  })(ParseErrorCode || (ParseErrorCode = {}));

  // src/gtaViCheatCatalog.json
  var gtaViCheatCatalog_default = { codes: 38, scripts: 44, flagTables: [{ block: 4, key: "$0x6df5d2cf", player: 0, ids: [1003749379, 2381709331, 807665719, 668663882, 1976172627, 1327956069, 4279959688, 3010396297, 1520042148, 2168062144, 3356426443, 1378156840, 3260547399, 1474232680, 3025863022, 1527251332, 3192521111, 4050715059, 4108780005, 2408186346, 496239097, 495321600, 16515606, 1215889949, 74646066, 999162477, 1537081992, 820118159, 866124433, 3890414232, 2708013746, 3686531786, 3795190486, 2393834217, 3710124779, 3507684088, 577372932, 851182350, 3220570969, 2157904739, 1421345657, 2242970492, 2975925124, 2326528925, 382403514, 666174422, 780272607, 1324090349, 3478324211, 178521087, 1731462146, 2021852169, 3602121750, 3775136793, 1262027811, 218825787, 535102542, 3265725530, 1242956893, 814089314, 949683315, 2965111944, 3425895572, 231015592, 1364395200, 1790248170, 3933406463, 1017120024, 4054517058, 3806332246, 1955136889, 4142269873, 494667200, 1683162574, 891946465, 770442792, 1901069875, 2255685197, 1608451680, 3612018272, 2919761508, 3335980663, 2437547646, 3085436584, 2888107723, 2792163044, 786564846, 512427764, 427689770, 3057780533, 4171827009, 911673189, 102827891, 2862221216, 2296121255, 1856702384, 3809937329, 3224766463, 3139700739, 1349650446, 3705210928, 4181592151, 783026270, 1285032059, 4218554504, 2229602490, 483330237, 3304851647, 2620393692, 3798403359, 1974274392, 309922152, 2019232123, 569772420, 3265071505, 2165639587, 633866671, 1056311746, 1909262793, 2652637674, 941099512, 411961849, 607062523, 4154919416, 629082627, 3403614723, 1472596550, 3838511715, 4004907642, 1787431595, 3450473134, 2102004438, 277613299, 1128270625, 4183690019, 3642493739, 1966934840, 948898639, 3221949282, 1192430441, 1526532992, 2996767672, 2676558836, 3424390144, 58723330, 3209759756, 3641969691, 405212228, 2181827686, 223874162, 1327172747, 2443316365, 3700427927, 1487539390, 3812035777, 2142309575, 955387081, 2244021458, 514591971, 848170218, 387910905, 1877675258, 773917950, 2770668833, 2196442404, 1711738230, 1658654081, 404622728, 2872905108, 3523939735, 1095175601, 3267366365, 372968950, 1290210845, 1670385249, 2294550201, 3782545114, 127995629, 794889967, 4256567024, 580521719, 950734595, 482938649, 945753899, 2708672316, 1997016894, 4004253511, 1146556267, 966070168, 3392147354, 2496728987, 2696613798, 4217835433, 230035375, 1702170547, 2813136858, 263393255, 3036155913, 2983989277, 1460211832, 1675038843, 2129465464, 2943357052, 812060821, 1220612248, 4236644509, 3583185060, 1801851075, 188223686, 4271313133, 3940028654, 819138819, 2136871178, 419500328, 397807927, 2948272451, 1939345735, 2125205845, 4209316184, 3418100080, 2912751985, 2699104661, 673518028, 689902035, 338694612, 987435494, 934220325, 1330254406, 1166348890, 4195684967, 2906329726, 2563379841, 1790448259, 981537427, 3664515799, 4223865597, 1210585861, 3673494285, 3800896278, 4186772271, 3383759676, 2246316880, 2059408212, 1189155679, 1650922348, 1942033261, 3587052440, 3915715548, 165811166, 3070235650, 246682636, 1081807906, 4070118468, 1522930761, 3937342550, 902042726, 4139455598, 1920537727, 1799492760, 3172209827, 4123661507, 1645024488, 1979651306, 1739986161, 1397822739, 4289926429, 3826128197, 2845447495, 1021777226, 1578177878, 1497175383, 3930723717, 125834638, 1977554354, 132453821, 980227525, 3165001168, 614208987, 3617199585, 1644369399, 96343566, 3936753171, 3300070946, 3597866550, 1436292670, 697243205, 1706169963, 407180937, 208279203, 984487594, 1580406501, 21632753, 2919896842, 3780843276, 495589205, 458233687, 4068415367, 775952284, 589043617, 1387403173, 1691752377, 4286257084, 2686195653, 3207272391, 1354242004, 304224224, 3678672908, 2850494503, 4238743592, 653531209, 61937745, 175773797, 2754222188, 1668290678, 1823807622, 3450935458, 354293934, 3259898047, 2999785710, 3990427894, 915806485, 963582265, 1117919562, 2707298635, 1628707163, 1551571337, 2173639100, 2347964861, 1467816399, 2579110404, 3396016662, 3930987038, 1722358358, 2257721954, 1761942169, 320084647, 2764380846, 1913985731, 3208911567, 1514019553, 1702239064, 1456675696, 2118523806, 2972326813, 1775442905, 895818732, 208542729, 3321043986, 3859487775, 463281194, 281156716, 524164218, 61480075, 2062949520, 1675893914, 2734365870, 1734155540, 3107396884, 753605966, 2391481688, 3669106011, 3023773029, 2246450579, 728899028, 2409242070, 2696093166, 210902517, 2612010490, 1548164658, 2842828348, 2373000862, 2803834552, 2054627020, 2408980201, 3756728061, 3919978244, 3355385609, 4014153492, 531504924, 2036997930, 3576831797, 1777344312, 905256811, 3714719667, 4053737405, 2428837841, 2819956729, 2895978491, 4026671131, 2112036899, 889659462, 2225676381, 1369514095, 4201324672, 2371231888, 1696407697, 3984597141, 727916706, 358555815, 1244733612, 1717182645, 784867511, 1332879548, 2955681986, 489234628, 1634672859, 399515942, 2336170317, 455221583, 2392924542, 3299942787, 2151489959, 808591790, 491921844, 1507074552, 2226397695, 794632734, 612901409, 3056804439, 3656917607, 3698598505, 1232347763, 4049937033, 290136731, 2172592795, 23929503, 3331596978, 1924735676, 1355162314, 239739597, 2783060692, 1158423261, 792208116, 93135606, 364323585, 2990088990, 338305894, 1905468272, 1731666846, 1877681075, 1820140472, 674505675, 3666224137, 3480953938, 2881168472, 1432233060, 4086441064, 1610097809, 498869420, 4024247481, 785458407, 1832658166, 2119574888, 3177325934, 4160824695, 1027548540, 4230358414, 1503733147, 224601530, 2908235211, 1019291102, 3010012653, 877536768, 650651168, 1797989930, 3752535613, 3105629767, 727066191, 1667180149, 2688624273, 2957518509, 2304190130, 1031808707, 2713790149, 2550212338, 3365873401, 1805526804, 738273057, 2922456910, 994781010, 2331649878, 2054432611, 174008175, 4253951882, 3838453662, 331032496, 503654324, 1289955288, 3514705919, 3514705958, 2298947641, 1586964563, 3567659092, 1628907638, 2994022518, 3846580363, 2306287763, 1668688049, 3317246152, 923674854, 595929328, 2082941169, 911026456, 574040354, 2880514341, 2605066542, 482027846, 1746872653, 2898209112, 2989697436, 3417516445, 524036550, 3773376975, 3157273089, 843131395, 907160066, 783297043, 2776312350, 3965004326, 806758972, 3136105094, 3832556225, 983378642, 2523146967, 2877631244, 1837771537, 185150239, 3267832613, 488713015, 2342398801, 2686397340, 1340484516, 3246992340, 3142724571, 3139185654, 1851665418, 3790875668, 895953943, 2548182063, 2981833779, 981150817, 1170353247, 1683434615, 3849530502, 4101319819, 3229428900, 3508284615, 2072718538, 1219439851, 3962711294, 2489527582, 2740792612, 293612855, 3500289356, 464268622, 3091869094, 28585433, 3237686748, 157232613, 3100192271, 1045769780, 3558223432, 2361536074, 2643078771, 1954164352, 2159816328, 1873227416, 2807115432, 118828718, 640167610, 1817390808, 1805201134, 1208823541, 1909337876, 3700895511, 4045156147, 776744756, 1682583400, 1053765484, 1904422771, 2885758858, 3945344920, 1780363173, 1537355693, 2962501559, 482947067, 2245210118, 2968268830, 1562521633, 583675949, 2216964153, 1276522554, 2980851771, 1251618904, 154153057, 1278881893, 2491232398, 1154035891, 232009942, 1962619094, 4128125147, 3328454935, 4213125416, 1025716528, 977547570, 2119643450, 484258110, 3524014404, 1939419475, 2137338195, 759902565, 3834720629, 218444191, 2180723103, 3406180778, 3805491631, 191312304, 2204381637, 840577486, 2450141654, 1464938997, 3923456505, 2585342459, 2822189592, 1385116213, 2416849494, 233321054, 1377841763, 3394712254, 259142346, 2292200144, 3803067089, 1141453536, 2472751864, 170079001, 1896428332, 598160178, 2243703645, 2246521698, 2529833852, 908866430, 1172517780, 1377514400, 1036071849, 511128502, 2856727529, 521810956, 2813867041, 1376662584, 2785162308, 3787994177, 832386133, 1308243044, 2356163700, 959001728, 597505173, 3342218392, 2251240601, 2665952475, 1224815842, 609629426, 2721133837, 558118158, 3318625561, 3754964253, 3776328998, 3984864549, 3098752334, 964965796, 2063611301, 2068067748, 103626157, 3400414655, 47265227, 2397386185, 883635684, 3561698793, 1400649218, 602420875, 4052104850, 2693346986, 1289107116, 2819634872, 3613341368, 1542338265, 1431975645, 2890282784, 3941676840, 1034958691, 1496528751, 1448621937, 3053336431, 1132083073, 2079012788, 3628742625, 2896312301, 2647472113, 3658364920, 1574582268, 721696790, 2702391318, 2600876073, 2611230777, 1717123139, 791885910, 2309568646, 331167942, 293353705, 1254897902, 4202772743, 2309044503, 683686176, 3883546943, 1206270272, 195049805, 920664399, 3054778715, 4291508569, 2961389963, 491796923, 2460760540, 326908390, 351943169, 2569484810, 3425647116, 2916432429, 219232818, 707017274, 3052550746, 3905895006, 744831593, 1963866736, 3514710676, 301742749, 260782756, 1299069606, 3763157671, 3796318952, 335624947, 3641260787, 2573482790, 1751202618, 2470394685, 2938518377, 869874572, 1043872652, 2355051443, 3426958271, 3755228103, 1947286528, 186203158, 2130394198, 1417034844, 1635597411, 3034266734, 6700164, 1774599324, 325467304, 535772349, 2507422918, 846281948, 1967406317, 4002168091, 2344369458, 619658549, 2416459067, 1514945859, 2795453807, 3659742582, 3984342401, 4257627526, 1622162834, 208092599, 271465918, 854539739, 3127328231, 3379445232, 4128390646, 3282714147, 4032970282, 2831760980, 2803842653, 1641102957, 3635428978, 3914153585, 2898214529, 551763593, 3289333444, 1262960343, 1082670813, 3863166707, 3696180983, 2208579325, 1969897217, 893402973, 3241754461, 882065254, 294076279, 2101952402, 1380859798, 2907455407, 3718791099, 1017855933, 3252240323, 2527281124, 3817488401, 1548435511, 1077231675, 1803698237, 3604496461, 3876798553, 487997557, 1119305854, 2105294991, 3404218550, 1017659581, 1797210302, 2632270025, 1770209488, 3043901685, 3088859382, 2111521022, 3623174400, 3387048203, 2842509632, 2673623365, 3437773134, 716980594, 1489715578, 1398227364, 774914498, 1364804034, 4110107106, 2248753665, 3436397090, 510018087, 2037531182, 1324565045, 1089815216, 3980935914, 1040990966, 2575516417, 4038083328, 4091626248, 947536664, 2438873908, 2281521999, 3985261387, 1650279258, 1680425827, 1855144805, 2125218719, 1504658389, 854934504, 3418768367, 2130854910, 1296712712, 4225647634, 1737442332, 2172732463, 4220535894, 2886485130, 2320712851, 346047643, 1143555280, 3509798128, 3764405499, 700925228, 1259488583, 2505000277, 21906782, 1909409123, 3007333800, 843531693, 7882168, 572868029, 3354543556, 2595833296, 2914862573, 1568622089, 2586330636, 1909999133, 2524792453, 1024411270, 158746297, 552617657, 1274496704, 1603946181, 183977677, 1180911328, 146163457, 3389540124, 1154369338, 1500661629, 1294026653, 4052699048, 3841738681, 2563852237, 2296989669, 3725936628, 1569277971, 3998173233, 2561034298, 2138916936, 3920054354, 800278643, 87836804, 2832222352, 663439520, 1660831909, 1792297134, 1430800585, 3323939019, 3298773196, 1164462338, 3987294473, 2709408016, 1003964735, 2824227162, 790514024, 3774564726, 2399422858, 1472022927, 864635288, 525879708, 959924636, 2534230446, 1371228640, 1793411557, 4173941228, 308169271, 2061388351, 2558741058, 2461157959, 2328906334, 1293437543, 4132457072, 71453328, 940198581, 2076920506, 1191791351, 1467435774, 3591260932, 74730247, 2108050208, 2504215367, 2640989025, 2602126191, 545278866, 1044269979, 718949280, 1851935671, 1722829809, 2376813565, 2686340115, 4247800952, 819612863, 3044035842, 989285712, 1765035347, 2480360802, 3942665586, 398478721, 1477987748, 422530492, 2921024988, 981421537, 1392004592, 3213250051, 2247970318, 3561246249, 697126448, 345591354, 554978877, 3840036466, 2631618172, 3302575811, 641748681, 2296794847, 3714928370, 938102522, 3027193598, 260460301, 3071495955, 1685933888, 3667742539, 1950175060, 2783006548, 4035989383, 1915047860, 3308146622, 813846473, 322195412, 4090318877, 3647688739, 345985092, 2356236368, 1622823021, 4017836174, 4284371114, 1963610322, 3941355824, 3911536957, 3104854352, 715739504, 4099494296, 4118761919, 3317715393, 3291566555, 441078270, 2240041492, 2182173231, 2849264175, 3091878461, 4267921985, 3402453584, 3005698722, 3424015047, 3279377121, 1814254335, 838161190, 2552779562, 643584819, 1548309314, 2171360087, 3369816954, 1698386852, 2695320510, 3501806538, 1871467491, 3128120298, 3666891882, 1045582956, 4282864805, 1630098608, 1318606031, 146953445, 2475185393, 2649380091, 948196614, 1801803021, 3612038417, 2987349278, 231494972, 1053250937, 2711704982, 1481332134, 2922730959, 1754093044, 4171322931, 213866051, 3046659658, 234182278, 617371312, 1227577014, 1280726724, 3029882564, 918378238, 3747108657, 2435864392, 2095404878, 4238956369, 3848034147, 2649642881, 707155872, 2658490272, 1978095537, 3957544888, 1743017987, 799889431, 189814819, 4236269607, 2034784308, 3280492629, 1543329888, 1584617587, 3106691207, 3608041626, 809720045, 2932168947, 2133547265, 2067683594, 3336132875, 3722271005, 4024129821, 3769194810, 2120374594, 4069218662, 3178649966, 2815383946, 854546850, 3030014391, 2605406648, 564222397, 1318017484, 3324402141, 2568378896, 1152211568, 188766844, 2608290433, 1910332191, 2925681483, 823876470, 1314413447, 1531075494, 3858062251, 1066425279, 2936036319, 2176146403, 37772264, 4163591159, 2751093769, 1174952981, 2713672747, 1389845550, 8870992, 2461621352, 3472776307, 1277779063, 923098236, 1687444613, 662592689, 3133168834, 316628167, 2509593803, 489184475, 2278907102, 2864798960, 285760754, 2416401658, 3856030991, 889412912, 3098434870, 2539609420, 1704025469, 939941251, 2352176529, 3291307431, 363617743, 1674599909, 2358074871, 1710579203, 2784583199, 3102301759, 1657495114, 1050173005, 3018612339, 724196986, 3604373137, 2609208988, 1557225139, 2320785097, 3417136873, 11296513, 3846201146, 2604752702, 1017536326, 1665883995, 2053332836, 667705191, 3776012184, 2870697901, 1424383930, 3983433736, 3727712275, 1964335126, 2296012846, 2016698431, 624451649, 3389087832, 1656316027, 3101843594, 3045679253, 998924440, 1494311067, 1868456098, 2728157355, 3876348076, 3433849012, 2104254665, 2852348116, 2706858221, 2708627728, 2107728155, 1231642908, 2602328380, 2946195774, 2717147460, 3487850826, 1681219929, 2850316634, 1445224805, 3878248824, 1271554511, 85156336, 3609747991, 543253042, 3085001369, 747528865, 2626446003, 3733611189, 3125109481, 2964284217, 4061881170, 2847171461, 1222009757, 3231671206, 787833788, 1645831114, 3117442016, 123233251, 19555332, 1419469834, 2913887242, 2931975197, 3721028672, 1931043923, 2769708122, 2605081711, 965371047, 18965677, 2594858156, 1672635571, 2548917455, 2924242166, 734029062, 1089430802, 4244727089, 2194236739, 3594347849, 1890870605, 1474258255, 2033083746, 3425920383, 2466276740, 1033987478, 4213007768, 3831916028, 1021797888, 3956893185, 3461834254, 4063782428, 3152504360, 5203498, 4002506336, 3249366648, 2011981433, 2058446460, 3255527058, 2653054627, 2625529509, 3946866355, 1018390224, 1055811282, 2568120032, 487089950, 667641636, 1378772791, 2704303957, 1351772012, 4199376757, 2154063751, 2277730217, 1261004735, 2259314687, 2625071102, 1224566792, 1355966472, 2126669853, 1600219173, 694183992, 1152215114, 2623629394, 657549456, 499083427, 312830160, 536766680, 558328113, 3331877209, 3252382045, 2024368480, 3945294223, 327117248, 2064345537, 4106971634, 3498469927, 4035668536, 4051331649, 3594021448, 2291296864, 758540911, 3218565811, 3156437687, 4177160885, 2072013518, 2975099620, 1865575176, 1374972691, 1593404196, 212101942, 1983933250, 3328273231, 3732302701, 4024068990, 194603912, 2365746058, 4191841181, 1300851618, 1532193751, 240544730, 945318881, 545483797, 2643880982, 1176005668, 3445058610, 1653173299, 557214786, 1026583619, 2422697026, 368143456, 1194683500, 642018436, 4189023408, 3797904577, 2193976530, 3886050537, 2338942230, 3264769330, 3464326462, 1544383832, 3866455410, 2894163393, 3850071503, 3388435941, 4109200917, 1495100966, 434073133, 3356061245, 1455124092, 1119645321, 4176834185, 2040819400, 2447994654, 1467838265, 3234688832, 3599068993, 1495887738, 62222226, 1902079957, 2023976934, 2988732469, 430141523, 3763761269, 170946710, 1945989284, 80965800, 1854369978, 3702419643, 3959517447, 1860596009, 683241791, 97677658, 3314315615, 4234703222, 1802072457, 2457956742, 1311666576, 3016978842, 3814551987, 3542184373, 1922724299, 2777248264, 449147401, 1651864075, 377123344, 3453186599, 730821189, 1884844663, 3115217529, 2432397963, 1965322895, 3433525903, 2284614292, 3740562076, 2037084846, 1985180400, 2936894218, 2653909785, 1334932257, 1016099628, 4053562182, 2045080411, 3561255812, 1972925366, 3670504376, 1431270342, 3202970566, 1351840739, 3918427201, 742093919, 1695577300, 563442913, 1112175865, 1609069822, 992245024, 3490739491, 2709222696, 4229592419, 3338368396, 3992286612, 77755803, 188380571, 2196993438, 1012364750, 3718936022, 3821762023, 932804178, 628717143, 3857544832, 235239041, 4003952278, 2949346977, 177108656, 3621680820, 2449176254, 3738138315, 2849994517, 2350675759, 1605400375, 246773665, 1772910506, 18249651, 1589147576, 755398623, 2463004640, 2921822178, 2559670254, 772175857, 342915060, 1435859023, 3142547559, 3435821181, 1940355206, 4180244626, 721713328, 2442426565, 1786804478, 3661920515, 2362407188, 3776411932, 3834018091, 3932649773, 3505158447, 2917431611, 1781233983, 1331329355, 836401491, 1238989187, 1219983749, 756316579, 2273802666, 523467193, 3611392453, 676755931, 2600303099, 3596122630, 785611281, 1958771265, 635402818, 2887547462, 2868607559, 486898260, 2135128732, 1238530821, 1874164502, 4034624322, 2097838923, 1512668008, 2513337196, 3499916162, 1436318623, 670333863, 2148629433, 3908336585, 3922426827, 3341974490, 282950619, 2697821154, 4078468124, 1060928583, 3147988045, 947354702, 2505604178, 1587772515, 4041374837, 1335721082, 642088078, 3876158610, 3703471275, 1510898899, 2875555033, 3929832681, 3821042923, 332168449, 1485602049, 2107800860, 1698004263, 3657071939, 1396538698, 3363601740, 2784001362, 1687518565, 1950055805, 2500558241, 3877993896, 104824281, 1481080308, 1210613250, 3425730063, 3898703371, 3263921702, 632192558, 3240656430, 3466690123, 384925305, 3447291603, 2091351787, 3311894305, 755728163, 446725934, 3596844873, 3873734474, 2304999248, 1032028006, 1008041846, 2504949626, 2639822725, 397574022, 1161068448, 4066344875, 2133360577, 3461644284, 786857980, 2637660195, 471826470, 2484371583, 21070005, 2621997257, 167149831, 4212752679, 1030455646, 2235531631, 3183378818, 3409609124, 225411502, 3294659016, 1184793068, 1034584559, 1997373983, 2732884549, 1689354838, 3327492708, 1256882797, 1409843900, 2549842621, 3621552838, 3921248980, 397378279, 1866826478, 3884810997, 2249229050, 4047733504, 1764852488, 3826549515, 2172420877, 3778773784, 1315472200, 390628208, 1227654016, 4078470055, 377455558, 867075021, 1574601712, 1933804538, 4137976828, 1987937286, 1894548493, 1199473694, 1395950694, 1768981610, 2421720176, 164136060, 522618005, 2472969396, 870352080, 256541910, 2439677142, 1503298814, 4029908224, 2679407880, 374375725, 264013110, 1752139076, 2663286082, 2294056265, 3747513685, 403473766, 3276440968, 605848994, 1860273580, 224036288, 4010116558, 1292273116, 732988900, 3763373548, 4076570100, 2081916406, 2371978748, 1656718888, 3689317997, 702842503, 2418706080, 3856893602, 2644608695, 1310820026, 3078260488, 2230224657, 3027404581, 951551795, 2213513045, 2293008215, 3392767839, 3098904426, 3659827077, 4223109018, 4110124965, 2898823126, 3282077660, 1792641028, 449808411, 3418327091, 3716122729, 2527496304, 3656091761, 3469576363, 4006643888, 1988397263], unlockIds: [1003749379, 2381709331, 807665719, 668663882, 1976172627, 3010396297, 2168062144, 3356426443, 1378156840, 3025863022, 1527251332, 2408186346, 16515606, 1215889949, 999162477, 1537081992, 820118159, 3890414232, 2708013746, 2393834217, 3710124779, 3220570969, 2157904739, 1421345657, 2242970492, 2975925124, 2326528925, 382403514, 666174422, 780272607, 1324090349, 1731462146, 3602121750, 1262027811, 218825787, 3265725530, 2965111944, 231015592, 1790248170, 3933406463, 3806332246, 4142269873, 494667200, 891946465, 770442792, 1901069875, 2255685197, 2919761508, 3335980663, 2437547646, 3085436584, 2888107723, 2792163044, 786564846, 512427764, 911673189, 102827891, 2862221216, 3139700739, 4218554504, 2229602490, 483330237, 2620393692, 2019232123, 3265071505, 2165639587, 1056311746, 1909262793, 2652637674, 941099512, 411961849, 607062523, 4154919416, 629082627, 1472596550, 4004907642, 1787431595, 4183690019, 1526532992, 2676558836, 58723330, 3209759756, 405212228, 1327172747, 2443316365, 3812035777, 2142309575, 955387081, 2244021458, 514591971, 848170218, 387910905, 1877675258, 773917950, 2770668833, 2196442404, 1711738230, 1658654081, 2872905108, 3523939735, 1095175601, 3267366365, 372968950, 1290210845, 127995629, 794889967, 950734595, 482938649, 945753899, 2708672316, 4004253511, 1146556267, 3392147354, 2496728987, 2696613798, 230035375, 2813136858, 2983989277, 1460211832, 2129465464, 2943357052, 812060821, 4236644509, 3583185060, 1801851075, 188223686, 4271313133, 3940028654, 819138819, 2136871178, 419500328, 397807927, 2948272451, 1939345735, 2125205845, 4209316184, 3418100080, 2912751985, 2699104661, 689902035, 987435494, 934220325, 2906329726, 2563379841, 1790448259, 981537427, 3664515799, 1210585861, 3800896278, 2246316880, 2059408212, 1650922348, 1942033261, 3915715548, 165811166, 246682636, 1522930761, 3937342550, 4139455598, 1920537727, 1799492760, 3172209827, 1739986161, 4289926429, 3826128197, 1497175383, 3930723717, 125834638, 3617199585, 1436292670, 1706169963, 407180937, 208279203, 984487594, 2919896842, 3780843276, 495589205, 4068415367, 589043617, 1387403173, 1691752377, 3207272391, 1354242004, 3678672908, 2850494503, 4238743592, 653531209, 61937745, 1823807622, 3450935458, 2999785710, 3990427894, 915806485, 2707298635, 2347964861, 2579110404, 1722358358, 2257721954, 320084647, 1913985731, 1702239064, 1456675696, 2972326813, 1775442905, 895818732, 3859487775, 463281194, 281156716, 524164218, 2062949520, 1675893914, 2734365870, 3023773029, 728899028, 2409242070, 2696093166, 210902517, 1548164658, 2842828348, 2373000862, 2408980201, 3756728061, 3919978244, 4014153492, 531504924, 1777344312, 3714719667, 4053737405, 2428837841, 2819956729, 2895978491, 2112036899, 889659462, 1369514095, 2371231888, 1696407697, 1244733612, 1717182645, 1332879548, 1634672859, 455221583, 2392924542, 3299942787, 2151489959, 808591790, 1507074552, 2226397695, 3056804439, 3698598505, 4049937033, 290136731, 23929503, 3331596978, 1355162314, 239739597, 2783060692, 1905468272, 1731666846, 3480953938, 2881168472, 1432233060, 4086441064, 1610097809, 498869420, 1832658166, 2119574888, 4160824695, 1027548540, 4230358414, 1503733147, 224601530, 2908235211, 3010012653, 877536768, 1797989930, 3752535613, 3105629767, 2688624273, 2957518509, 2304190130, 1031808707, 2550212338, 3365873401, 1805526804, 738273057, 994781010, 2331649878, 2054432611, 3838453662, 331032496, 503654324, 1289955288, 3514705958, 2298947641, 3567659092, 2994022518, 3846580363, 2306287763, 1668688049, 3317246152, 2082941169, 911026456, 574040354, 2605066542, 1746872653, 2898209112, 3157273089, 907160066, 2776312350, 3965004326, 3832556225, 2523146967, 2877631244, 3267832613, 488713015, 2686397340, 1340484516, 3142724571, 3139185654, 895953943, 2981833779, 981150817, 1683434615, 3508284615, 2072718538, 1219439851, 3962711294, 2489527582, 293612855, 3500289356, 3091869094, 157232613, 3100192271, 2361536074, 1954164352, 2159816328, 2807115432, 118828718, 640167610, 1208823541, 1909337876, 3700895511, 4045156147, 776744756, 1682583400, 1053765484, 2885758858, 3945344920, 2245210118, 2968268830, 583675949, 1276522554, 2980851771, 154153057, 1278881893, 1154035891, 232009942, 4128125147, 4213125416, 977547570, 2119643450, 1939419475, 2137338195, 759902565, 2180723103, 3805491631, 191312304, 2204381637, 2450141654, 1464938997, 2585342459, 2416849494, 233321054, 259142346, 3803067089, 1141453536, 1896428332, 598160178, 2246521698, 2529833852, 1172517780, 1377514400, 511128502, 2856727529, 521810956, 2813867041, 1376662584, 2785162308, 3787994177, 832386133, 1308243044, 2356163700, 597505173, 2251240601, 2665952475, 1224815842, 609629426, 3318625561, 3776328998, 3984864549, 3098752334, 2063611301, 2068067748, 103626157, 3561698793, 2693346986, 3613341368, 1542338265, 3053336431, 3628742625, 3658364920, 1574582268, 721696790, 2600876073, 2611230777, 1717123139, 791885910, 331167942, 293353705, 4202772743, 195049805, 920664399, 4291508569, 2460760540, 326908390, 3425647116, 219232818, 3052550746, 3514710676, 301742749, 260782756, 3763157671, 3796318952, 335624947, 2573482790, 1751202618, 2470394685, 2938518377, 1043872652, 2355051443, 3426958271, 1947286528, 186203158, 1417034844, 1635597411, 3034266734, 325467304, 535772349, 846281948, 1967406317, 4002168091, 619658549, 1514945859, 4257627526, 1622162834, 271465918, 854539739, 3127328231, 3379445232, 4128390646, 3282714147, 4032970282, 2803842653, 3289333444, 1262960343, 1082670813, 2208579325, 893402973, 3241754461, 2101952402, 2907455407, 1017855933, 3252240323, 2527281124, 3817488401, 1803698237, 3604496461, 3876798553, 3404218550, 1797210302, 2632270025, 3623174400, 3387048203, 716980594, 1398227364, 1364804034, 4110107106, 2248753665, 510018087, 3980935914, 1040990966, 4091626248, 947536664, 2438873908, 1650279258, 2125218719, 1504658389, 854934504, 2130854910, 4225647634, 1737442332, 2172732463, 2886485130, 2320712851, 346047643, 1143555280, 3509798128, 3764405499, 700925228, 1259488583, 21906782, 1909409123, 3007333800, 7882168, 3354543556, 1568622089, 2586330636, 2524792453, 1024411270, 552617657, 183977677, 1180911328, 3389540124, 1154369338, 1500661629, 4052699048, 3841738681, 2563852237, 2296989669, 3725936628, 1569277971, 3998173233, 2561034298, 2138916936, 3920054354, 800278643, 2832222352, 663439520, 1660831909, 1792297134, 1430800585, 3323939019, 1164462338, 3987294473, 2709408016, 1003964735, 2824227162, 790514024, 3774564726, 2399422858, 1472022927, 525879708, 959924636, 2534230446, 1371228640, 4173941228, 308169271, 2461157959, 1293437543, 4132457072, 71453328, 940198581, 1191791351, 3591260932, 2108050208, 2640989025, 2602126191, 545278866, 1044269979, 718949280, 1722829809, 2376813565, 2686340115, 4247800952, 819612863, 989285712, 1765035347, 398478721, 1477987748, 422530492, 1392004592, 3561246249, 345591354, 3840036466, 2631618172, 641748681, 2296794847, 938102522, 260460301, 3071495955, 3667742539, 4035989383, 1915047860, 813846473, 322195412, 4090318877, 3647688739, 2356236368, 1622823021, 4017836174, 4284371114, 1963610322, 3941355824, 3911536957, 3104854352, 715739504, 4118761919, 3317715393, 3291566555, 441078270, 2182173231, 2849264175, 3091878461, 4267921985, 3279377121, 1814254335, 2552779562, 1548309314, 3369816954, 1698386852, 3501806538, 3666891882, 1630098608, 1318606031, 2475185393, 1801803021, 3612038417, 231494972, 1053250937, 2711704982, 2922730959, 1754093044, 4171322931, 3046659658, 3029882564, 918378238, 3747108657, 2435864392, 2095404878, 4238956369, 3848034147, 2649642881, 707155872, 2658490272, 1978095537, 3957544888, 1743017987, 799889431, 4236269607, 2034784308, 1543329888, 1584617587, 3106691207, 2932168947, 2133547265, 3336132875, 3722271005, 4024129821, 2120374594, 4069218662, 3178649966, 854546850, 3030014391, 564222397, 2568378896, 1152211568, 188766844, 2608290433, 1910332191, 2925681483, 823876470, 1314413447, 2936036319, 4163591159, 2751093769, 1174952981, 2713672747, 1389845550, 1277779063, 1687444613, 662592689, 3133168834, 2509593803, 2864798960, 285760754, 2416401658, 3098434870, 2539609420, 1704025469, 939941251, 2352176529, 3291307431, 363617743, 1674599909, 2358074871, 1710579203, 3102301759, 3018612339, 724196986, 2609208988, 2320785097, 3417136873, 3846201146, 2604752702, 1017536326, 2053332836, 3776012184, 2870697901, 1424383930, 3983433736, 1964335126, 2296012846, 2016698431, 624451649, 3389087832, 1656316027, 998924440, 3876348076, 2104254665, 2852348116, 2602328380, 2717147460, 3487850826, 2850316634, 1445224805, 3609747991, 543253042, 3085001369, 2626446003, 3733611189, 3125109481, 1222009757, 1645831114, 123233251, 19555332, 1419469834, 2913887242, 2931975197, 3721028672, 1931043923, 2605081711, 965371047, 18965677, 2594858156, 2924242166, 1089430802, 4244727089, 2194236739, 3594347849, 1890870605, 1474258255, 2033083746, 3425920383, 2466276740, 1033987478, 3831916028, 3956893185, 4002506336, 3249366648, 2011981433, 3255527058, 2625529509, 1018390224, 487089950, 667641636, 1378772791, 2704303957, 1351772012, 2154063751, 1261004735, 2259314687, 2625071102, 2126669853, 1600219173, 694183992, 2623629394, 657549456, 499083427, 312830160, 536766680, 327117248, 4106971634, 4035668536, 4051331649, 3594021448, 2291296864, 3218565811, 2072013518, 1865575176, 1374972691, 1983933250, 3732302701, 4024068990, 194603912, 2365746058, 1300851618, 945318881, 3445058610, 1653173299, 557214786, 1026583619, 2422697026, 368143456, 3797904577, 2193976530, 3886050537, 2338942230, 1544383832, 3866455410, 2894163393, 3850071503, 4109200917, 1495100966, 434073133, 3356061245, 1455124092, 1119645321, 2040819400, 2447994654, 1467838265, 3234688832, 3599068993, 1495887738, 62222226, 1902079957, 2023976934, 430141523, 3763761269, 170946710, 80965800, 1854369978, 1860596009, 683241791, 2457956742, 3016978842, 3814551987, 3542184373, 2777248264, 449147401, 1651864075, 377123344, 3453186599, 730821189, 3740562076, 2037084846, 1985180400, 2936894218, 2653909785, 1016099628, 2045080411, 3670504376, 1431270342, 3202970566, 1351840739, 742093919, 1695577300, 1609069822, 992245024, 3490739491, 4229592419, 3338368396, 3992286612, 77755803, 188380571, 3718936022, 3821762023, 235239041, 2949346977, 177108656, 3738138315, 2849994517, 1605400375, 1772910506, 18249651, 1589147576, 2463004640, 2921822178, 2559670254, 772175857, 342915060, 1435859023, 3435821181, 1940355206, 2442426565, 1786804478, 3661920515, 2362407188, 3834018091, 3932649773, 3505158447, 2917431611, 1781233983, 1331329355, 836401491, 756316579, 2273802666, 3611392453, 2600303099, 3596122630, 785611281, 1958771265, 635402818, 2887547462, 2868607559, 2135128732, 1238530821, 4034624322, 1512668008, 2513337196, 3499916162, 1436318623, 3908336585, 3341974490, 282950619, 4078468124, 1060928583, 3147988045, 2505604178, 1587772515, 642088078, 2875555033, 3821042923, 332168449, 1485602049, 2107800860, 1698004263, 3657071939, 2784001362, 1687518565, 1950055805, 2500558241, 104824281, 1481080308, 1210613250, 3425730063, 3263921702, 632192558, 3466690123, 384925305, 3447291603, 755728163, 446725934, 1032028006, 1008041846, 2639822725, 397574022, 1161068448, 4066344875, 2133360577, 3461644284, 786857980, 2637660195, 2484371583, 21070005, 2621997257, 4212752679, 2235531631, 3183378818, 3409609124, 225411502, 1184793068, 1034584559, 1997373983, 2732884549, 3327492708, 1409843900, 397378279, 3884810997, 2249229050, 1764852488, 3826549515, 2172420877, 390628208, 4078470055, 377455558, 1574601712, 1933804538, 4137976828, 1987937286, 1894548493, 1199473694, 1395950694, 1768981610, 2421720176, 164136060, 2472969396, 4029908224, 2679407880, 264013110, 3747513685, 403473766, 3276440968, 224036288, 4010116558, 1292273116, 732988900, 4076570100, 2081916406, 1656718888, 3689317997, 702842503, 3856893602, 2644608695, 1310820026, 3078260488, 2230224657, 2293008215, 3392767839, 3659827077, 4110124965, 1792641028, 449808411, 3418327091, 2527496304, 3656091761, 3469576363, 1988397263, 697243205, 4099494296, 3776411932] }, { block: 5, key: "$0x7f587594", player: 1, ids: [2885060859, 299206932, 3168373022, 2802026786, 567314742, 2154924353, 2786822473, 2076936533, 855083371, 327649657, 3390605690, 28084644, 3241576868, 2397276588, 3139144132, 1223789012, 266373609, 4020472304, 3088288254, 1432062463, 1472236067, 1484884531, 4011231809, 3333589574, 1358465646, 2823785069, 747014807, 823429802, 234654384, 618564285, 783518402, 3731524314, 2184809222, 128617224, 2723973896, 2091223859, 3306457909, 508988216, 2610793281, 2941160267, 1738640228, 1441434491, 2194377605, 1387105279, 3482881058, 4183526447, 2064616522, 2454162517, 286624882, 3408956574, 1355058350, 2947845296, 3320220847, 2207026417, 3928067315, 3803614455, 2994507009, 3497299239, 676760875, 674336050, 611355978, 3838283094, 613977469, 2844626305, 3583610258, 2768670105, 2110229935, 1282575798, 22580669, 3302133216, 3585248736, 636849682, 993824284, 1574932e3, 1600949824, 3874983498, 3049229912, 777358938, 1220906594, 4215836263, 1667403386, 714182288, 2325057172, 2307624647, 2940964550, 2981334730, 1841008351, 2219282149, 3773402889, 1139642122, 4135751539, 2445119362, 2389741443, 4240150448, 2497482694, 2555219942, 1791266847, 770084916, 2310246470, 524128332, 2340720719, 4062023765, 3796734085, 855150783, 1998098631, 1227722966, 1786745184, 2801570148, 3831468407, 4034564542, 2481295831, 1302696428, 2274529788, 4123628024, 809144844, 3463418388, 3959198234, 1894552098, 977375850, 2071040631, 4035023483, 1727566460, 2452787837, 2458358412, 1561301656, 657756826, 2944701087, 14848693, 491885260, 1039307472, 1445630740, 1521390387, 1248629575, 451580773, 3323433852, 2776142740, 1247581110, 714380236, 3781858251, 2755630066, 531272705, 3062404110, 459576353, 276861995, 4029322289, 2091684944, 3539833954, 1967559791, 1120900213, 2384499839, 352556192, 1599247526, 639407293, 2989593804, 3912406226, 2333185252, 790402279, 1226151143, 3617035529, 2537067786, 4198667533, 3542783262, 2210698571, 2409993558, 4167275865, 10917238, 776443263, 991991170, 1705350595, 921343452, 1096980002, 2166986300, 3259668030, 2345834057, 234264172, 744855150, 1918801539, 1914934938, 1415419548, 1462015651, 3298858676, 226334455, 471570175, 1631426331, 3183712047, 556373818, 2361300806, 4230715228, 123639657, 2859177883, 938645415, 1253414882, 1275893753, 999659522, 1421383719, 3466565720, 1442355296, 402167907, 237410411, 1274255470, 2108463239, 869505199, 4080900280, 78026943, 2794952907, 4143552740, 1917360376, 74946812, 1656592646, 2914228513, 1973131566, 3886651694, 943167797, 899520937, 16619967, 888445377, 1217960412, 299014632, 1805621755, 1546230347, 3984562790, 3913325189, 3591936652, 2984745630, 1736219311, 3670842047, 1118149346, 3522337527, 2107087625, 329161490, 114203431, 3522534185, 2137955148, 3365837670, 3059194769, 2240453523, 1312463791, 73702321, 2629671862, 663067577, 2545064889, 582261712, 592485330, 2304351202, 2730662890, 3277626353, 4086799356, 2446105606, 2565315618, 243964976, 2889391186, 1345690734, 1578867822, 1783143542, 3401292927, 2956041346, 4137983116, 2288491670, 1177001135, 1572379825, 1984208057, 1821285588, 3092618473, 4120878359, 2156829984, 3486817578, 2479201659, 1445174663, 1607572878, 1848286647, 791780808, 4277706202, 405380613, 8560155, 3951926817, 40345156, 902471250, 975478376, 820747889, 4161445524, 2468257433, 1500356262, 420650692, 994156262, 36871940, 3617038088, 2528550672, 2282331936, 2536939298, 1039114035, 1277796169, 1921490775, 3669598069, 764714889, 135045015, 2342952875, 755343293, 1583652803, 3153436627, 943562724, 3555500009, 672636908, 25141229, 3897663468, 1294835712, 997302274, 3106447432, 2012520531, 356294751, 2992414872, 1567334560, 2022613183, 1495572682, 752853206, 1125359832, 3417481554, 3523256659, 3349258589, 4071989595, 4270301538, 2170331495, 1462215032, 3532169634, 2435883496, 37265949, 2187829826, 1010082384, 3119161942, 1888526944, 583901804, 3446579824, 1671209592, 830317195, 2503451283, 233218714, 1879220912, 257532598, 2409407164, 3457000122, 1307091655, 3464143569, 1372824297, 196190976, 1277207297, 3122438937, 1871225645, 3894911836, 3042616186, 1523819465, 2107679711, 606708753, 4171539483, 670606406, 605267038, 102409345, 2301011099, 1313907880, 108307630, 3873678562, 2906301678, 1825744153, 4245660974, 2975704413, 3304433019, 4064191885, 1490593195, 2952177095, 3136988627, 2663425512, 2789058041, 1070048783, 2273027632, 764651065, 867411543, 4151748204, 1850517129, 2788468363, 4077561497, 2484971205, 2418124489, 4231636699, 436709089, 1545578248, 862299937, 905160484, 347907929, 116369267, 350267296, 3697190822, 1474078663, 823896017, 2140116, 314222573, 2376509427, 988784635, 2243995670, 3254823047, 1763879065, 772122791, 2151000281, 3509037279, 3078793505, 1071229227, 3238045996, 1293396273, 1377151286, 1310501208, 3703941464, 3643582814, 2071505257, 3715082610, 3017320867, 3068307879, 1859037662, 4039485948, 3796675131, 2116856389, 4162628180, 2980620893, 559458926, 2837293695, 3971000997, 4080708294, 2779032275, 3806046941, 3211373293, 3322522369, 1453697801, 3429411616, 1932700462, 4275415879, 4259228507, 637578099, 776579970, 2948901781, 2881596334, 2674240432, 1374333881, 488549307, 2731387848, 380283872, 2113448936, 1195813923, 2209786930, 2237508662, 919317562, 212970579, 34122847, 1598598258, 3459820671, 246066320, 4266044558, 102739099, 2321656987, 1743760560, 3550194905, 754953441, 2992155909, 867740937, 2021109030, 1632546108, 166243650, 3236408663, 2591534430, 3856117087, 3767053668, 503033189, 3790581164, 4007636399, 412003769, 2729618883, 522890698, 3018894801, 2950016491, 669494788, 3724193304, 2104536617, 3250957873, 183873111, 4071337565, 2214243953, 3781078657, 1245097631, 2907877035, 410955473, 4039683802, 247049950, 3691949790, 2193141472, 982167279, 340373234, 1476636429, 2746986262, 723103529, 4055019308, 3690049343, 2703273851, 3303583631, 2899029915, 1229959086, 1409265598, 2273882066, 3159011319, 1134342178, 3239555128, 3368988742, 1529524301, 622899287, 504082534, 1151905894, 3405361262, 948088953, 610840775, 86749392, 3647254753, 1579921669, 178237714, 4162040088, 4153848128, 1906749786, 106344810, 1716695431, 560312736, 922005938, 3389698512, 1141092821, 1982378496, 1025618491, 925151805, 2779558465, 3355947586, 295809610, 3422990937, 200979042, 1416082130, 445690608, 581153529, 1888269066, 3929256763, 3852055384, 41202536, 3156259703, 3498423189, 1570550682, 1683862465, 365081546, 3692082144, 1366995952, 3011818489, 845591558, 1452586006, 3497440306, 2574627950, 2479404245, 1142666460, 180532483, 1039316237, 3339040045, 2578625838, 3535648059, 3086595394, 1194964301, 2442442082, 2164569444, 2062464377, 1247065472, 2976691593, 193901963, 3089675667, 2466624919, 2168174008, 1842329034, 2634659280, 2874389975, 1484109276, 3388716514, 1335146069, 3877221988, 1973597806, 2297673365, 3355424419, 4213290690, 1196275417, 2894706405, 1042986735, 3592271660, 1595717466, 17807195, 1927788380, 2818750411, 1494857680, 223721428, 1212921819, 910014430, 946976810, 1049606188, 4087527489, 413579341, 299481178, 2793388129, 1423816894, 2068494578, 2403580163, 4258838802, 1282390294, 2690234652, 689420580, 694663471, 2992814397, 3010574680, 1544927593, 3659774330, 1176942980, 1356315018, 4152342925, 3771316645, 3030759877, 4161649121, 145668601, 3891247620, 772520469, 2619324950, 2049686053, 1314372159, 3177757248, 3267607158, 1932835453, 470661766, 2083502739, 55491223, 3172580012, 1082768059, 1815788219, 635222732, 960674522, 3561208546, 3293231849, 3315514140, 1126087458, 777829158, 2234432308, 4043750232, 4286298998, 753646470, 727169959, 3026172854, 3953441758, 1623571440, 3219438593, 1424800776, 1175829523, 1897839682, 1880079433, 2528951402, 3145251964, 3943283847, 1416215708, 4005346464, 324517032, 4162632892, 3757817031, 2368716021, 3653745915, 2814557442, 1667153173, 1371585818, 4133338396, 1349631306, 2434252114, 1529658723, 562871677, 281918850, 922205622, 2034613709, 2211626449, 588627538, 735297122, 3800088168, 1811922622, 1038401218, 457227984, 3892428518, 1534639858, 1934016262, 1440923401, 2166079284, 1551941451, 2874916709, 4255170464, 1086504888, 680640460, 4099194849, 4012621803, 2891694073, 3018833923, 1913045018, 9617458, 2902573162, 1586086165, 3826041171, 1970192746, 2778513791, 1183105485, 1650770399, 1305330175, 188400147, 3827941941, 1930936890, 922272329, 1244971601, 2611462750, 2619523692, 257671808, 2583872138, 3674391228, 1328661203, 2351481580, 2982331168, 228901725, 647414631, 652198767, 1472185262, 2989671425, 1043448884, 2613101647, 485868646, 35046504, 1859437672, 3586376817, 3269248121, 1088668802, 3326919810, 462472363, 2509096126, 2255537361, 3598959912, 3013592383, 918603085, 1223279997, 3292972414, 966182330, 3801269731, 3168323079, 3172517389, 4125017619, 3175663130, 3947087394, 2203239977, 350864950, 433768048, 1791215285, 1405535941, 1292224217, 1555154667, 113231602, 2303641337, 1955120892, 1257686788, 2339161865, 625723147, 2557134621, 2174928710, 2980300625, 235587431, 173983611, 1268762496, 1446102926, 3250505624, 1893320612, 178571176, 2773010370, 3831547869, 558155755, 349161485, 3371288594, 4192192533, 61392938, 4276865069, 2313865278, 3467888724, 2011482205, 565495915, 4281387129, 2680539266, 3950758022, 843434134, 1904462001, 1148635336, 1694746825, 3316762839, 760006898, 2126891263, 57067817, 1967704364, 1265486127, 3385641268, 376228162, 2537015654, 3647064521, 2933443060, 4042967581, 461687339, 967100978, 2835466805, 1125435974, 3172780627, 4243245678, 2957167232, 2129054369, 1339411133, 3183266515, 1280232162, 25414387, 985647860, 1653394175, 3446786829, 3130968853, 2290535232, 4056796011, 209046387, 940428183, 3677866903, 1373621156, 3136539556, 238209982, 1775750077, 2152975347, 1767230476, 1651231774, 1186188356, 2910440564, 889965687, 2105461998, 1223675164, 1361562909, 18599198, 2761870626, 3181890867, 2325138745, 2631781692, 236178758, 1310510417, 151833954, 3708013921, 3693989270, 1309396385, 952880549, 2392706469, 2264714746, 410373627, 3554987537, 2441989656, 1693044287, 2809581186, 2084294331, 2878787329, 825216832, 3081686856, 2776354662, 523620214, 2661011335, 2705051534, 793825168, 2350501777, 3498561424, 1793118137, 1939984323, 2946879450, 822595569, 1232195628, 4027830356, 9359446, 2896744542, 4151103597, 151244915, 1370148982, 2365509781, 96194757, 2494681335, 2650919199, 2298663201, 1897255226, 3370897779, 3500265859, 739758479, 1298518427, 2916864427, 3932869046, 1396494812, 714592772, 2516439562, 2101924367, 4169781781, 3052261922, 1950339634, 1995690571, 1616958043, 3197489758, 3513504375, 3832009334, 2504839814, 3527725729, 1475990181, 2879443644, 2774258380, 1716245217, 3621835516, 3797537549, 3595490113, 465163100, 3644380066, 2726745018, 2420102089, 3900429275, 2554909672, 2793853954, 3179074625, 2260390997, 2174800987, 3487421538, 2402800739, 2993345697, 1683150037, 490198249, 4005680370, 1562891526, 3161969930, 1092539678, 1881003343, 1090704728, 766236003, 3523138950, 684053902, 1749800343, 2014893473, 1223087556, 570021323, 1432147405, 1759630836, 4163098100, 117691974, 1891948125, 3893220968, 218355334, 2587678342, 2314196645, 2700531367, 794416834, 507631310, 3028145874, 3985102559, 4145927902, 694146794, 3461666544, 1372641037, 412669713, 2335561512, 753915697, 1259984693, 3350386485, 2960250720, 1949554544, 1739642738, 974575488, 209639301, 2719078278, 1750521742, 26269592, 85841816, 1801705427, 29022165, 3705853915, 4221229053, 469358600, 1874122764, 2309543974, 1608833112, 2680871012, 1771755637, 4030978176, 39770256, 3294484622, 1833162978, 1761335553, 1231083785, 3657750797, 3202144527, 4009023764, 722786595, 455530820, 4146714948, 1062590795, 4643163, 2252527975, 170383720, 2539903380, 476764568, 1327487383, 97769905, 2588203442, 3459701188, 1190451666, 2542524885, 4057913828, 2637486583, 2527255046, 2592725516, 2563496463, 1505483289, 1812126239, 1967053345, 931125801, 3561871921, 3954694728, 3961969226, 4055620198, 264231535, 466147951, 3757890164, 20175477, 4263959171, 2838485773, 4230929196, 1664736051, 1698290505, 1878252385, 3810122594, 157145977, 2104220540, 3297237894, 922147743, 273406933, 650566615, 2572803053, 2676743161, 3764771835, 3495615497, 3960200298, 329833593, 1677647007, 3693141152, 4237089960, 3649887416, 1428020421, 3052330199, 3488603377, 3272531203, 3534675231, 861920555, 3084901685, 3962887477, 2036194647, 2836192613, 216063353, 3687505280, 3818773899, 1638784446, 2396184016, 2020138530, 1790828070, 3793149489, 2293882435, 2041699945, 3996245646, 240377530, 2477121223, 2637946568, 547413706, 654040781, 84598492, 2992693029, 613080887, 1649336142, 2039799638, 2525355868, 1221713771, 2692669299, 2755714972, 4155432869, 3542605761, 3194740727, 3978092537, 195682319, 2363809808, 1152639010, 2609700947, 1374740575, 917954674, 2406801544, 3118915732, 3936673958, 1479205042, 2893865166, 1707466975, 3911966997, 2741690650, 2326585633, 2166939945, 3469795629, 1657987387, 1283449212, 1489822081, 3466060168, 3970097554, 2511135146, 1406329279, 4119978453, 3778929112, 3887260162, 3100369446, 3998016042, 882500153, 466477636, 1036116557, 2652365391, 1551950453, 4262584965, 3177046687, 3369198250, 2192368340, 3500401385, 3916555023, 372892442, 500359965, 979559198, 3867534127, 3724600131, 3187139425, 498262882, 3256804197, 2663310203, 3653231489, 3817989034, 3343639527, 70968298, 493413359, 420013048, 2402673666, 1310712843, 4220970015, 3868779575, 1800528958, 2373182548, 1299047524, 3033982094, 1311564948, 2083513520, 2575099096, 1582359778, 905110771, 2586305795, 1431692580, 2221598021, 3395675461, 1697768793, 1724704115, 321119627, 777774488, 979756441, 3387745689, 1964238248, 1784538565, 2794841591, 3511543304, 2824070681, 1927865888, 2525029932, 1268573774, 1574299245, 835905136, 1942021821, 1505814225, 1061086972, 2730485514, 128837419, 1463805754, 3806848841, 2731468620, 3579373392, 1570629465, 1794369371, 1860560747, 1705437036, 692316066, 4275955667, 1465968628, 53405693, 3948341269, 2221467677, 2744051791, 1638983761, 1754654824, 1052043380, 3168462971, 1862396040, 3598903442, 2906122388, 2740578535, 3134384386, 3131762993, 3602246020, 746449313, 3147360681, 702015959, 2435574280, 490859027, 2028333606, 3061705260, 1109387827, 1635445305, 2616977991, 1168632437, 905702011, 1762454156, 806021791, 1303308997, 2588994257, 2490297073, 1586621172, 2583292662, 3544640272, 1187113761, 3801803617, 3987794791, 2645224325, 915991455, 1259596718, 3997756352, 1400368070, 1741351897, 2631527407, 4086885387, 1001647122, 2091183177, 1109453908, 4087082135, 2331438263, 4041665726, 1499983043, 2210720965, 2731863281, 1882057986, 1294724368, 1266085160, 825945441, 3955682659, 3084053895, 560852364, 4293848468, 346287512, 386788774, 3145067999, 3145657837, 1052634612, 2118184435, 1001713142, 404680220, 1627713064, 2556227122, 2533486164, 753135214, 1410395771, 3879923355, 2367614635, 2852974273, 2336878284, 1376317144, 2143416097, 793767779, 2990337894, 1888481138, 1637216152, 3037982640, 2173759417, 4225167304, 3443650516, 3970756570, 281800684, 1020194825, 3938906120, 1385492495, 3811635236, 3239571607, 2526146772, 1772286166, 2996695264, 3120361702, 41808131, 847638815, 96203054, 617738597, 1339683245, 165278130, 2657546677, 296743401, 3316249105, 1603072545, 3875467833, 167703114, 1673065077, 778957492, 3692884725, 2658661126, 227078936, 2867852084, 1300099907, 2439377738, 4180144970, 2415653714, 2694378370, 2901144460, 1970860956, 698741664, 347009974, 4030395321, 1369764814, 4198888399, 2972316639, 2637689839, 2418406387, 3926258738, 2924606520, 2994074688, 3706188896, 480113785, 162657409, 3761108123, 3290100918, 2673538233, 3282433218, 4140430539, 2000549073, 2229990619, 294384873, 1013445869, 2374628611, 3936351512, 708310322, 301593911, 3725981013, 874640731, 294188386, 966391157, 349238653, 1610216843, 2289497503, 3114268128, 107148787, 160101890, 2069755395, 2920805908, 668661294, 3471242829, 2544891470, 65074782, 2619078258, 3303995013, 4054447794, 2560095924, 1786115777, 963114698, 4258920158, 305198818, 3498571490, 718075624, 4162647822, 1950480154, 209450797, 3963352908, 1104017244, 2653943686, 3089495993, 612300803, 3481466884, 2498689033, 2252142660, 2208757845, 1624963171, 760019047, 2830170228, 1937766532, 3900045455, 103807121, 1262024865, 4232706213, 2900162761, 1962670290, 1707407622, 1373829394, 2782132499, 3054827843, 1506867583, 3812358528, 2904947094, 2777282977, 3782343074, 1128397229, 4157864370, 1446246869, 1891564002, 1723988453, 4259379694, 2599352827, 2131425790, 3953719851, 2786458162, 3477928499, 3710319155, 2537880129, 691534422, 2015492726, 3195796160, 2114517713, 2915760890, 3965647629, 1191377710, 598342453, 1477376830, 786103115, 1101003598, 707918683, 929037167, 3021798265, 3125607310, 4036492245, 825228275, 1006763013, 4161535006, 2037775421, 541916250, 1195834465, 3010264171, 4151573623, 1736834225, 442760418, 1449262328, 1961688337, 2044394852, 3219062128, 1635515793, 4062510498, 3075145127, 1543634344, 235601340, 1705049552, 3074883131, 967441991, 2870345329, 3491495564, 491650711, 568721069, 3273981626, 2738224859, 131399409, 2290089720, 4116315909, 2132016951, 2631466813, 2659123071, 3859349394, 4294508451, 2852061107, 1735262148, 612564950, 2011824086, 4095541206], unlockIds: [2885060859, 299206932, 2802026786, 2786822473, 327649657, 3390605690, 28084644, 3241576868, 2397276588, 3139144132, 266373609, 3088288254, 1432062463, 1472236067, 4011231809, 3333589574, 1358465646, 2823785069, 618564285, 783518402, 3731524314, 2184809222, 128617224, 2723973896, 2091223859, 508988216, 2610793281, 1441434491, 1387105279, 3482881058, 4183526447, 2064616522, 2454162517, 3408956574, 2947845296, 3928067315, 3803614455, 2994507009, 3497299239, 676760875, 611355978, 2844626305, 2768670105, 3302133216, 3585248736, 636849682, 993824284, 1574932e3, 1600949824, 3874983498, 3049229912, 4215836263, 714182288, 2307624647, 2940964550, 2981334730, 1841008351, 2219282149, 1139642122, 4135751539, 2389741443, 4240150448, 2497482694, 2555219942, 1791266847, 770084916, 2310246470, 524128332, 4062023765, 3796734085, 855150783, 1998098631, 1227722966, 2481295831, 1302696428, 2274529788, 809144844, 3463418388, 3959198234, 1894552098, 977375850, 2071040631, 4035023483, 2458358412, 657756826, 14848693, 491885260, 1039307472, 1521390387, 1248629575, 451580773, 3323433852, 1247581110, 714380236, 531272705, 459576353, 2091684944, 3539833954, 1967559791, 1120900213, 352556192, 1599247526, 639407293, 2989593804, 3912406226, 2333185252, 790402279, 4198667533, 3542783262, 2210698571, 2409993558, 4167275865, 10917238, 776443263, 1096980002, 3259668030, 234264172, 744855150, 1918801539, 1415419548, 1462015651, 3298858676, 226334455, 471570175, 1631426331, 3183712047, 2361300806, 4230715228, 123639657, 938645415, 1253414882, 999659522, 402167907, 237410411, 1274255470, 2108463239, 869505199, 2794952907, 4143552740, 1917360376, 1656592646, 3886651694, 899520937, 16619967, 888445377, 1217960412, 299014632, 1546230347, 3591936652, 2984745630, 1736219311, 3670842047, 3522337527, 329161490, 3522534185, 3365837670, 3059194769, 2240453523, 73702321, 663067577, 592485330, 3277626353, 2565315618, 243964976, 2889391186, 1345690734, 2956041346, 2288491670, 1177001135, 1572379825, 1984208057, 1821285588, 3092618473, 4120878359, 1848286647, 405380613, 8560155, 40345156, 902471250, 4161445524, 1500356262, 420650692, 994156262, 36871940, 3617038088, 2536939298, 2342952875, 943562724, 672636908, 25141229, 3897663468, 997302274, 2012520531, 356294751, 2992414872, 1567334560, 2022613183, 1495572682, 752853206, 1125359832, 3417481554, 3349258589, 4071989595, 4270301538, 2170331495, 2435883496, 37265949, 2187829826, 1010082384, 3119161942, 583901804, 1671209592, 830317195, 2503451283, 257532598, 2409407164, 1372824297, 1277207297, 3894911836, 3042616186, 1523819465, 606708753, 4171539483, 670606406, 605267038, 102409345, 1313907880, 108307630, 3873678562, 2906301678, 1825744153, 2975704413, 4064191885, 1490593195, 2952177095, 2663425512, 2789058041, 867411543, 2788468363, 4077561497, 2484971205, 2418124489, 4231636699, 862299937, 905160484, 347907929, 116369267, 350267296, 823896017, 2140116, 314222573, 2376509427, 988784635, 3254823047, 772122791, 2151000281, 3509037279, 3078793505, 1310501208, 3703941464, 3643582814, 3715082610, 1859037662, 4039485948, 2116856389, 4162628180, 2980620893, 559458926, 2779032275, 3806046941, 1453697801, 3429411616, 4259228507, 2881596334, 2674240432, 488549307, 380283872, 2113448936, 1195813923, 2237508662, 919317562, 34122847, 1598598258, 246066320, 4266044558, 2321656987, 3550194905, 754953441, 2992155909, 1632546108, 166243650, 3236408663, 3856117087, 3790581164, 412003769, 2729618883, 522890698, 3018894801, 2950016491, 669494788, 3724193304, 2104536617, 183873111, 2214243953, 3781078657, 1245097631, 2907877035, 4039683802, 247049950, 3691949790, 2193141472, 982167279, 340373234, 1476636429, 2746986262, 723103529, 4055019308, 2703273851, 2899029915, 1409265598, 3159011319, 3368988742, 1529524301, 622899287, 1151905894, 3405361262, 948088953, 178237714, 4162040088, 4153848128, 1906749786, 560312736, 1141092821, 1025618491, 2779558465, 3355947586, 295809610, 3422990937, 445690608, 581153529, 3929256763, 41202536, 1683862465, 365081546, 3692082144, 1366995952, 845591558, 3497440306, 2479404245, 180532483, 2578625838, 3086595394, 1194964301, 2442442082, 2164569444, 2062464377, 1247065472, 2976691593, 193901963, 2466624919, 2168174008, 1842329034, 2634659280, 2874389975, 3388716514, 1335146069, 4213290690, 1196275417, 3592271660, 1927788380, 2818750411, 223721428, 1212921819, 910014430, 1049606188, 4087527489, 413579341, 299481178, 2793388129, 1423816894, 2068494578, 2403580163, 4258838802, 1282390294, 2690234652, 689420580, 694663471, 1176942980, 4161649121, 145668601, 3891247620, 772520469, 2619324950, 3177757248, 3267607158, 2083502739, 55491223, 3172580012, 1815788219, 635222732, 3561208546, 3293231849, 1126087458, 4286298998, 753646470, 727169959, 3026172854, 3953441758, 1623571440, 1175829523, 2528951402, 3943283847, 1416215708, 4005346464, 3653745915, 2814557442, 1371585818, 1349631306, 1529658723, 281918850, 922205622, 3800088168, 1038401218, 457227984, 3892428518, 1440923401, 2166079284, 1551941451, 680640460, 4012621803, 9617458, 1586086165, 1970192746, 2778513791, 1183105485, 1930936890, 922272329, 2619523692, 3674391228, 2982331168, 228901725, 647414631, 652198767, 1472185262, 2989671425, 2613101647, 35046504, 3269248121, 1088668802, 3326919810, 2509096126, 3598959912, 3013592383, 1223279997, 3292972414, 966182330, 3801269731, 3168323079, 4125017619, 3175663130, 3947087394, 2203239977, 350864950, 1791215285, 1555154667, 1257686788, 2339161865, 625723147, 2557134621, 2174928710, 235587431, 173983611, 1268762496, 3250505624, 1893320612, 178571176, 349161485, 3371288594, 4192192533, 4276865069, 2011482205, 4281387129, 2680539266, 1694746825, 760006898, 2126891263, 57067817, 1967704364, 1265486127, 3385641268, 2537015654, 4042967581, 461687339, 967100978, 1125435974, 3172780627, 4243245678, 2957167232, 2129054369, 1339411133, 3183266515, 1280232162, 1653394175, 3130968853, 2290535232, 4056796011, 209046387, 940428183, 3677866903, 238209982, 1775750077, 2152975347, 1651231774, 1223675164, 1361562909, 2761870626, 1310510417, 952880549, 2392706469, 3554987537, 2441989656, 1693044287, 2084294331, 825216832, 3081686856, 2776354662, 2661011335, 2705051534, 2350501777, 3498561424, 1793118137, 822595569, 1232195628, 4027830356, 9359446, 2896744542, 4151103597, 1370148982, 96194757, 2494681335, 2298663201, 1897255226, 3370897779, 2916864427, 3932869046, 1396494812, 714592772, 2101924367, 3197489758, 3513504375, 3832009334, 2504839814, 3527725729, 1475990181, 2774258380, 1716245217, 3621835516, 3797537549, 465163100, 2420102089, 3900429275, 2554909672, 2174800987, 1683150037, 490198249, 4005680370, 1881003343, 1090704728, 766236003, 3523138950, 684053902, 1749800343, 1223087556, 570021323, 4163098100, 117691974, 1891948125, 3893220968, 218355334, 2587678342, 507631310, 3028145874, 3985102559, 4145927902, 694146794, 1372641037, 412669713, 2335561512, 753915697, 3350386485, 2960250720, 1949554544, 974575488, 1750521742, 26269592, 85841816, 1801705427, 29022165, 3705853915, 1874122764, 2309543974, 1608833112, 1771755637, 3294484622, 1833162978, 1761335553, 3657750797, 3202144527, 4009023764, 722786595, 455530820, 4146714948, 1062590795, 4643163, 2252527975, 170383720, 2539903380, 476764568, 2588203442, 3459701188, 1190451666, 4057913828, 2637486583, 2527255046, 2592725516, 2563496463, 1505483289, 1812126239, 1967053345, 931125801, 4055620198, 466147951, 3757890164, 20175477, 4263959171, 2838485773, 4230929196, 1664736051, 1878252385, 3810122594, 157145977, 2104220540, 3297237894, 922147743, 273406933, 650566615, 2572803053, 2676743161, 3764771835, 3495615497, 3960200298, 1677647007, 3693141152, 3649887416, 1428020421, 3488603377, 3272531203, 3534675231, 861920555, 3084901685, 3962887477, 2036194647, 2836192613, 216063353, 3687505280, 1638784446, 2020138530, 1790828070, 3793149489, 2293882435, 2041699945, 3996245646, 240377530, 2637946568, 84598492, 613080887, 1649336142, 2525355868, 1221713771, 2755714972, 4155432869, 3542605761, 3194740727, 3978092537, 195682319, 1152639010, 2609700947, 1374740575, 917954674, 2406801544, 3936673958, 2893865166, 1707466975, 3911966997, 2741690650, 2166939945, 3469795629, 1283449212, 1489822081, 3466060168, 1406329279, 4119978453, 3778929112, 3887260162, 882500153, 1036116557, 2652365391, 4262584965, 3177046687, 2192368340, 3500401385, 979559198, 3724600131, 3187139425, 3256804197, 2663310203, 3653231489, 3817989034, 3343639527, 70968298, 493413359, 420013048, 4220970015, 2373182548, 1299047524, 3033982094, 2575099096, 1582359778, 905110771, 1697768793, 1724704115, 321119627, 1964238248, 1784538565, 2824070681, 1268573774, 835905136, 2730485514, 128837419, 1463805754, 3806848841, 2731468620, 3579373392, 1570629465, 1794369371, 1860560747, 1705437036, 692316066, 3948341269, 2221467677, 1754654824, 1052043380, 3168462971, 2906122388, 2740578535, 3131762993, 3602246020, 490859027, 2028333606, 1635445305, 2616977991, 1168632437, 806021791, 1303308997, 2588994257, 1187113761, 3987794791, 2645224325, 915991455, 1259596718, 3997756352, 1400368070, 2631527407, 4086885387, 2091183177, 1109453908, 4087082135, 2331438263, 4041665726, 2210720965, 2731863281, 1882057986, 1294724368, 1266085160, 825945441, 3955682659, 560852364, 4293848468, 386788774, 3145067999, 3145657837, 1001713142, 404680220, 1627713064, 2556227122, 2533486164, 753135214, 1410395771, 2367614635, 2852974273, 2336878284, 1376317144, 793767779, 1888481138, 4225167304, 3443650516, 3970756570, 281800684, 1020194825, 3938906120, 3811635236, 3239571607, 2526146772, 1772286166, 41808131, 165278130, 2657546677, 1603072545, 3875467833, 167703114, 1673065077, 778957492, 1300099907, 4180144970, 2415653714, 2694378370, 2901144460, 1970860956, 698741664, 347009974, 4030395321, 1369764814, 4198888399, 2972316639, 2637689839, 2418406387, 3926258738, 2924606520, 3706188896, 480113785, 2673538233, 2229990619, 294384873, 1013445869, 2374628611, 3936351512, 708310322, 966391157, 1610216843, 2289497503, 107148787, 2544891470, 2619078258, 4054447794, 2560095924, 1786115777, 963114698, 4258920158, 305198818, 718075624, 4162647822, 1950480154, 209450797, 3963352908, 1104017244, 2653943686, 3481466884, 2252142660, 2208757845, 1624963171, 760019047, 1937766532, 3900045455, 103807121, 1262024865, 4232706213, 1962670290, 1707407622, 1373829394, 3812358528, 2904947094, 2777282977, 4157864370, 1446246869, 1891564002, 4259379694, 2131425790, 2786458162, 3477928499, 2015492726, 3195796160, 2114517713, 2915760890, 3965647629, 598342453, 786103115, 929037167, 4036492245, 825228275, 4161535006, 541916250, 3010264171, 1736834225, 1449262328, 2044394852, 1635515793, 4062510498, 3075145127, 3074883131, 967441991, 2870345329, 491650711, 568721069, 2738224859, 131399409, 2132016951, 2659123071, 2852061107, 1735262148, 612564950, 2011824086, 3583610258, 2755630066] }], groups: [{ id: "0x348d4be2", rows: [{ id: "0xaf850e8d", shape: { $type: "0x209f39e2" } }, { id: "0xbd49aa16", shape: { $type: "0x209f39e2" } }, { id: "0x21257204", shape: { $type: "0x209f39e2" } }, { id: "0x13a0d6fb", shape: { $type: "0x209f39e2" } }, { id: "0x45cb3b4f", shape: { $type: "0x209f39e2" } }, { id: "0x36399c2c", shape: { $type: "0x209f39e2" } }, { id: "0xd88de0da", shape: { $type: "0x209f39e2" } }, { id: "0xcadb4575", shape: { $type: "0x209f39e2" } }, { id: "0xfd1ba9f1", shape: { $type: "0x209f39e2" } }, { id: "0x3c690b8e", shape: { $type: "0x209f39e2" } }, { id: "0x2241d73c", shape: { $type: "0x209f39e2" } }, { id: "0xcabd2838", shape: { $type: "0x209f39e2" } }, { id: "0x8b8e2c87", shape: { $type: "0x209f39e2" } }, { id: "0xbf719465", shape: { $type: "0x209f39e2" } }, { id: "0x2778e472", shape: { $type: "0x209f39e2" } }, { id: "0x15884091", shape: { $type: "0x209f39e2" } }, { id: "0x62ebdb5b", shape: { $type: "0x209f39e2" } }, { id: "0xf92507cb", shape: { $type: "0x209f39e2" } }, { id: "0x44ae9ee1", shape: { $type: "0x209f39e2" } }, { id: "0x71df7942", shape: { $type: "0x209f39e2" } }, { id: "0xd6a01a0d", shape: { $type: "0x209f39e2" } }, { id: "0x0918fefe", shape: { $type: "0x209f39e2" } }, { id: "0xea51c170", shape: { $type: "0x209f39e2" } }, { id: "0x69dc408b", shape: { $type: "0x209f39e2" } }, { id: "0x9c9825fe", shape: { $type: "0x209f39e2" } }, { id: "0x8dff08cc", shape: { $type: "0x209f39e2" } }, { id: "0x8450c383", shape: { $type: "0x209f39e2" } }, { id: "0xcbe6d2ae", shape: { $type: "0x209f39e2" } }, { id: "0x6a1d0f1c", shape: { $type: "0x209f39e2" } }, { id: "0xad7995d4", shape: { $type: "0x209f39e2" } }, { id: "0xdda87631", shape: { $type: "0x209f39e2" } }, { id: "0xdcaa0171", shape: { $type: "0x209f39e2" } }, { id: "0x4be1dfe3", shape: { $type: "0x209f39e2" } }, { id: "0x39c83bb0", shape: { $type: "0x209f39e2" } }, { id: "0xb56d32f8", shape: { $type: "0x209f39e2" } }, { id: "0xa3730f04", shape: { $type: "0x209f39e2" } }, { id: "0x12ea6df1", shape: { $type: "0x209f39e2" } }, { id: "0x008ac932", shape: { $type: "0x209f39e2" } }, { id: "0x5c818122", shape: { $type: "0x209f39e2" } }, { id: "0xca205c52", shape: { $type: "0x209f39e2" } }, { id: "0x713a950b", shape: { $type: "0x209f39e2" } }, { id: "0xaa5d8750", shape: { $type: "0x209f39e2" } }, { id: "0xb8672363", shape: { $type: "0x209f39e2" } }, { id: "0xd5005c95", shape: { $type: "0x209f39e2" } }, { id: "0xe2c2f81a", shape: { $type: "0x209f39e2" } }, { id: "0xd51b5cc7", shape: { $type: "0x209f39e2" } }, { id: "0xe37df98c", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0xf13a1508", shape: { $type: "0x209f39e2" } }, { id: "0x01f9b687", shape: { $type: "0x209f39e2" } }, { id: "0x37bca20c", shape: { $type: "0x209f39e2" } }, { id: "0xbf0895b1", shape: { $type: "0x209f39e2" } }, { id: "0x04a5a0ce", shape: { $type: "0x209f39e2" } }, { id: "0x72cdfd39", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x25e86353", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }] }, { id: "0xe7c89bfd", rows: [{ id: "0xbd727676", shape: { $type: "0x209f39e2" } }, { id: "0x4668296a", shape: { $type: "0x209f39e2" } }, { id: "0x10aa01a7", shape: { $type: 1716046905, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x4554012f", shape: { $type: 1716046905, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0xac11e69c", shape: { $type: "0x209f39e2" } }, { id: "0x552bd329", shape: { $type: 1716046905, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x0640fd66", shape: { $type: "0x209f39e2" } }, { id: "0xaa33199d", shape: { $type: "0x209f39e2" } }, { id: "0x6a1edb91", shape: { $type: 1716046905, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x1b85c526", shape: { $type: 1716046905, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0xe7fb8b30", shape: { $type: "0x209f39e2" } }, { id: "0xac919cb4", shape: { $type: 1716046905, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0xb52cc5cb", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x8138d8c7", shape: { $type: 1632762658, $0x7f35e4f5: "number", $0x371c022c: { $data: "string" } } }, { id: "0x4fcbd21e", shape: { $type: "0x209f39e2" } }, { id: "0x6af5279b", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }] }, { id: "0xd6d53427", rows: [{ id: "0xb47e7a74", shape: { $type: "0x209f39e2" } }, { id: "0x45114a22", shape: { $type: "0x209f39e2" } }, { id: "0xab40ebc9", shape: { $type: "0x209f39e2" } }, { id: "0x69ea7515", shape: { $type: "0x209f39e2" } }, { id: "0x93c167e8", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0xe7fb8d9d", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x2185857e", shape: { $type: 1632762658, $0x7f35e4f5: "number", $0x371c022c: { $data: "string" } } }, { id: "0x7251a43b", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0xf01756a3", shape: { $type: "0x209f39e2" } }, { id: "0x03ace5ed", shape: { $type: "0x209f39e2" } }, { id: "0xd40c07aa", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x69d73f42", shape: { $type: "0x209f39e2" } }, { id: "0x73049a44", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x95e3faca", shape: { $type: "0x209f39e2" } }, { id: "0x81b4c218", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0xce2b3393", shape: { $type: "0x209f39e2" } }, { id: "0xcc6427bc", shape: { $type: "0x209f39e2" } }, { id: "0x869e9aa8", shape: { $type: "0x209f39e2" } }, { id: "0x71d02e27", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0xa976680f", shape: { $type: 4011723164, $0xa0f018c6: [{ $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } }, { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } }, { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } }, { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } }, { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } }, { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } }] } }, { id: "0x5d5dc42e", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0xfb6c7959", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0xfbd6b7fe", shape: { $type: "0x209f39e2" } }, { id: "0xd67c8051", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x6ca2e622", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0xc2737d73", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0xccda9645", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0xe9902a97", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x9896d0e2", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x3ad12871", shape: { $type: "0x209f39e2" } }, { id: "0x4d256389", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0xe29bc6d2", shape: { $type: "0x209f39e2" } }, { id: "0x9a79a2b4", shape: { $type: "0x209f39e2" } }, { id: "0xeb403ceb", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x91a70a6b", shape: { $type: "0x209f39e2" } }, { id: "0x6ea8045f", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x676be3fa", shape: { $type: "0x209f39e2" } }, { id: "0x357874b7", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0xd7c77713", shape: { $type: "0x209f39e2" } }, { id: "0x6ae016a0", shape: { $type: "0x209f39e2" } }, { id: "0x25f5ca4f", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x9b29a915", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x33ac72c7", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x0c7d4ae2", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x1c461386", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x731194da", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x95f34935", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0xc77c2c46", shape: { $type: "0x209f39e2" } }, { id: "0xb0f97f25", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x9f3bdbaa", shape: { $type: "0x209f39e2" } }, { id: "0x8194a05c", shape: { $type: "0x209f39e2" } }, { id: "0x7f9c9c6c", shape: { $type: "0x209f39e2" } }, { id: "0x6683ea3b", shape: { $type: "0x209f39e2" } }, { id: "0x5428c585", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x1bb8d4be", shape: { $type: "0x209f39e2" } }, { id: "0x38d30eda", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x54a75aa0", shape: { $type: "0x209f39e2" } }, { id: "0x5ae6671e", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0x303291b7", shape: { $type: "0x209f39e2" } }, { id: "0x4664be1b", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }, { id: "0xfe29adb2", shape: { $type: "0x209f39e2" } }, { id: "0x0bfc4957", shape: { $type: 3423802967, $0x7f35e4f5: "number", $0x371c022c: { $0xf489d8ba: { $data: "string" }, $0xf50c1b43: { $data: "string" }, $0x24d122e8: { $data: "string" } } } }] }] };

  // src/jsav.ts
  var decoder = new TextDecoder("utf-8", { fatal: true });
  function parseJsav(data) {
    if (data.length < 32 || String.fromCharCode(...data.subarray(0, 4)) !== "JSAV") throw new Error("Not a readable JSAV file. Both decryption layers must be removed first.");
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const version = view.getUint32(4, true), codes = view.getUint32(8, true), scripts = view.getUint32(12, true);
    const count = codes + scripts;
    if (version !== 3 || count < 1 || count > 4096) throw new Error("Unsupported JSAV version or block count.");
    const tableEnd = 16 + 20 * count;
    if (tableEnd > data.length) throw new Error("Truncated JSAV table.");
    const separators = [], raw = [];
    let cursor = tableEnd;
    for (let i = 0; i < count; i++) {
      const pos = view.getUint32(16 + 20 * i + 12, true), size = view.getUint32(16 + 20 * i + 16, true);
      if (pos < cursor || size < 2 || pos + size > data.length) throw new Error(`Invalid block offset/length at block ${i}.`);
      separators.push(data.slice(cursor, pos));
      const chunk = data.slice(pos, pos + size);
      try {
        JSON.parse(decoder.decode(chunk));
      } catch {
        throw new Error(`Block ${i} is not valid JSON.`);
      }
      raw.push(chunk);
      cursor = pos + size;
    }
    return { source: data, codes, scripts, count, tableEnd, separators, raw, tail: data.slice(cursor) };
  }
  function renderJsav(js) {
    const total = js.tableEnd + js.separators.reduce((n, s) => n + s.length, 0) + js.raw.reduce((n, r) => n + r.length, 0) + js.tail.length;
    const out = new Uint8Array(total);
    out.set(js.source.subarray(0, js.tableEnd));
    const view = new DataView(out.buffer);
    let cur = js.tableEnd;
    for (let i = 0; i < js.count; i++) {
      const separator = js.separators[i], raw = js.raw[i];
      if (!separator || !raw) throw new Error("Incomplete JSAV block table.");
      out.set(separator, cur);
      cur += separator.length;
      view.setUint32(16 + 20 * i + 12, cur, true);
      view.setUint32(16 + 20 * i + 16, raw.length, true);
      out.set(raw, cur);
      cur += raw.length;
    }
    out.set(js.tail, cur);
    return out;
  }
  function bytesEqual(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  // src/gtaViCheats.ts
  var ROOT = "$0x7a47cb05";
  var GROUPS = [ROOT, "$0x3000010d", "$0x0d01aa6b"];
  var EMPTY = { $type: "0x209f39e2" };
  var enc = new TextEncoder();
  var dec = new TextDecoder("utf-8", { fatal: true });
  var fail = () => {
    throw new Error("Cheat unlock is unavailable: this save does not match the observed layout. Nothing changed.");
  };
  function object(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return fail();
    return value;
  }
  function at(value, path) {
    for (const key of path) {
      if (!value || typeof value !== "object") return fail();
      value = value[key];
    }
    return value;
  }
  function matchesShape(value, shape) {
    if (Array.isArray(shape)) return Array.isArray(value) && value.length === shape.length && shape.every((s, i) => matchesShape(value[i], s));
    if (shape && typeof shape === "object") {
      if (!value || typeof value !== "object" || Array.isArray(value)) return false;
      const v = value, s = shape;
      return Object.keys(v).length === Object.keys(s).length && Object.entries(s).every(([key, expected]) => key === "$type" ? v[key] === expected : matchesShape(v[key], expected));
    }
    return typeof value === shape && (typeof value !== "number" || Number.isFinite(value));
  }
  function empty(value) {
    return !!value && typeof value === "object" && Object.keys(value).length === 1 && value.$type === EMPTY.$type;
  }
  function typedRecord(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    const t = value.$type;
    return Number.isSafeInteger(t);
  }
  function validateTree(node, depth = 0) {
    if (depth > 128) return fail();
    if (node.type === "object") {
      const keys = (node.children ?? []).map((child) => child.children?.[0]?.value);
      if (new Set(keys).size !== keys.length) return fail();
    }
    for (const child of node.children ?? []) validateTree(child, depth + 1);
  }
  function tree(text) {
    const errors = [];
    const node = parseTree2(text, errors, { disallowComments: true, allowTrailingComma: false });
    if (!node || errors.length) return fail();
    validateTree(node);
    return node;
  }
  function plan(js) {
    if (js.codes !== gtaViCheatCatalog_default.codes || js.scripts !== gtaViCheatCatalog_default.scripts) return fail();
    const targets = [];
    let flags = 0, prerequisites = 0, resets = 0;
    const body = (block) => {
      const raw = js.raw[block];
      if (!raw) return fail();
      const text = dec.decode(raw);
      tree(text);
      return JSON.parse(text);
    };
    for (const table of gtaViCheatCatalog_default.flagTables) {
      const base = [ROOT, table.key];
      const data = body(table.block);
      const ids = at(data, [...base, "$0xc17a88eb", "$data"]);
      const values = at(data, [...base, "$0xd681b464", "$data"]);
      if (!Array.isArray(ids) || !Array.isArray(values) || values.length !== ids.length || at(data, [...base, "$0x56585b94"]) !== table.player) return fail();
      const known = new Set(table.ids), unlocked = new Set(table.unlockIds);
      if (new Set(ids).size !== ids.length || ids.some((id) => !Number.isSafeInteger(id) || id < 0 || id > 4294967295)) return fail();
      if (!ids.some((id) => known.has(id))) return fail();
      ids.forEach((id, row) => {
        const value = values[row];
        if (!Number.isSafeInteger(value) || value < 0 || value > 255) return fail();
        if (unlocked.has(id) && value === 0) {
          flags++;
          targets.push({ block: table.block, path: [...base, "$0xd681b464", "$data", row], value: 2 });
        }
      });
    }
    const groups = at(body(20), GROUPS);
    if (!Array.isArray(groups)) return fail();
    const groupIds = groups.map((g) => at(g, ["$0xe3232852", "$data"]));
    if (new Set(groupIds).size !== groupIds.length) return fail();
    for (const group of gtaViCheatCatalog_default.groups) {
      const gi = groupIds.indexOf(group.id);
      if (gi < 0) return fail();
      const g = object(groups[gi]), rows = g["$0x272d68ad"];
      if (g.$type !== 2748525082 || !Array.isArray(rows) || rows.length !== group.rows.length) return fail();
      const ids = rows.map((row) => at(row, ["$0xb96168ee", "$data"]));
      if (new Set(ids).size !== ids.length) return fail();
      for (const expected of group.rows) {
        const ri = ids.indexOf(expected.id);
        if (ri < 0) return fail();
        const row = object(rows[ri]), value = row["$0xb7440b46"];
        if (row.$type !== 1423554252 || typeof row["$0x5b6d61b8"] !== "boolean" || !empty(value) && !matchesShape(value, expected.shape) && !typedRecord(value)) return fail();
        const path = [...GROUPS, gi, "$0x272d68ad", ri];
        if (!row["$0x5b6d61b8"]) {
          prerequisites++;
          targets.push({ block: 20, path: [...path, "$0x5b6d61b8"], value: true });
        }
        if (!empty(value)) {
          resets++;
          targets.push({ block: 20, path: [...path, "$0xb7440b46"], value: EMPTY });
        }
      }
    }
    return { targets, info: { available: true, reason: "", flags, prerequisites, resets, alreadyApplied: targets.length === 0 } };
  }
  function inspectCheatUnlock(bytes) {
    try {
      return plan(parseJsav(bytes)).info;
    } catch (error) {
      return { available: false, reason: error instanceof Error ? error.message : "Unsupported save.", flags: 0, prerequisites: 0, resets: 0, alreadyApplied: false };
    }
  }
  function unlockAllCheats(bytes) {
    const js = parseJsav(bytes), { targets } = plan(js);
    const changed = new Set(targets.map((t) => t.block));
    for (const block of changed) {
      const raw = js.raw[block];
      if (!raw) return fail();
      const text = dec.decode(raw), nodes = tree(text);
      const patches = targets.filter((t) => t.block === block).map((target) => {
        const node = findNodeAtLocation2(nodes, target.path);
        if (!node) return fail();
        const start = enc.encode(text.slice(0, node.offset)).length;
        const end = start + enc.encode(text.slice(node.offset, node.offset + node.length)).length;
        const token = enc.encode(JSON.stringify(target.value));
        if (token.length > end - start) return fail();
        return { start, end, token, original: raw.slice(start, end), target };
      }).sort((a, b) => a.start - b.start);
      const result = raw.slice();
      let cursor = 0;
      for (const p of patches) {
        if (p.start < cursor) return fail();
        result.fill(32, p.start, p.end);
        result.set(p.token, p.start);
        cursor = p.end;
      }
      const readback2 = tree(dec.decode(result));
      for (const p of patches) {
        const node = findNodeAtLocation2(readback2, p.target.path);
        if (!node || JSON.stringify(getNodeValue2(node)) !== JSON.stringify(p.target.value)) throw new Error("Cheat readback failed. Nothing changed.");
      }
      const undo = result.slice();
      for (const p of patches) undo.set(p.original, p.start);
      if (!bytesEqual(undo, raw)) throw new Error("Unrelated cheat-block bytes changed. Nothing changed.");
      js.raw[block] = result;
    }
    const output = renderJsav(js), readback = parseJsav(output);
    const original = parseJsav(bytes);
    if (output.length !== bytes.length || !bytesEqual(output.subarray(0, js.tableEnd), bytes.subarray(0, js.tableEnd)) || !bytesEqual(readback.tail, original.tail)) return fail();
    for (let i = 0; i < js.count; i++) {
      if (!bytesEqual(readback.separators[i], original.separators[i]) || !changed.has(i) && !bytesEqual(readback.raw[i], original.raw[i])) return fail();
    }
    if (plan(readback).targets.length) throw new Error("Cheat export readback is incomplete. Nothing changed.");
    return output;
  }
  return __toCommonJS(entry_exports);
})();
GTA6Cheats.inspect = GTA6Cheats.inspectCheatUnlock;
GTA6Cheats.unlock = GTA6Cheats.unlockAllCheats;
if (typeof module === 'object' && module.exports) module.exports = GTA6Cheats;
else if (typeof self !== 'undefined') self.GTA6Cheats = GTA6Cheats;
