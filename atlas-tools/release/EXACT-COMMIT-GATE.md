# Exact-commit release gate

Automatic release branches can contain slashes. The promotion helper must find the Image rights gate by the immutable commit SHA, not by the branch-name filter, and must still match the returned head SHA exactly.

This records the invariant proved by `prove-release-promote.sh`.
