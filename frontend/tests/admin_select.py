"""Helpers for the shared Select combobox used across the admin UI (replaces native <select>)."""
import re


def _page(scope):
    return getattr(scope, 'page', scope)


def select_box(scope, label):
    """The combobox input whose visible label is exactly `label`."""
    return scope.get_by_role('combobox', name=label, exact=True)


def choose(scope, label, option):
    """Open the combobox labelled `label` and pick the option whose text starts with `option`."""
    select_box(scope, label).click()
    _page(scope).get_by_role('option', name=re.compile('^' + re.escape(option))).first.click()
