# Contributing to WispDrop

WispDrop is a study in radical simplicity. The user interface is insanely simple. Features are chosen very carefully because complexity grows quadratically since every feature potentially interferes with each other feature. We focus very narrowly on a single use case: instant file transfer.

We are not trying to optimize for some edge-cases. We are optimizing the user flow of the average users. Don't be sad if we decline your feature request for the sake of simplicity.

If you want to learn more about simplicity you can read [Insanely Simple: The Success](https://www.amazon.com/Insanely-Simple-Ken-Segall-audiobook/dp/B007Z9686O) or [Thinking, Fast and Slow](https://www.amazon.com/Thinking-Fast-Slow-Daniel-Kahneman/dp/0374533555).

## Things you can help with

- **Bug fixes** - Help us identify and fix bugs in the code
- **Feature requests** - Suggest new features or improvements
- **Documentation** - Improve the docs or translate them
- **Translations** - Help translate WispDrop into other languages
- **Testing** - Test new features and report issues
- **Design** - Help improve the user interface and experience

## Quick Start

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## Development

```bash
npm ci
npm start -- --localhost-only
```

Open <http://127.0.0.1:3000> to test your changes.

## Pull Request Guidelines

- Keep PRs focused on a single issue or feature
- Include tests for new functionality
- Update documentation as needed
- Follow the existing code style
