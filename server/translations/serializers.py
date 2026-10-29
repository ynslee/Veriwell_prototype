import re

from rest_framework import serializers

from translations.catalog import PLURAL_SUFFIX


class ReleaseManifestSerializer(serializers.Serializer):
    appVersion = serializers.CharField(max_length=100)
    runtimeVersion = serializers.CharField(max_length=100)
    buildNumber = serializers.CharField(max_length=100)
    updateId = serializers.CharField(max_length=128, allow_null=True)
    gitSha = serializers.RegexField(r"^[0-9a-fA-F]{1,64}$")
    generatedAt = serializers.DateTimeField()
    keys = serializers.ListField(child=serializers.CharField(max_length=255), max_length=50000)

    def validate_keys(self, keys: list[str]) -> list[str]:
        for key in keys:
            if not re.fullmatch(r"[a-z][\w-]*:[a-zA-Z]\w*(?:\.[a-zA-Z]\w*)*", key):
                raise serializers.ValidationError("Keys must be namespace-qualified.")
            if PLURAL_SUFFIX.search(key):
                raise serializers.ValidationError("Plural keys must be collapsed to their base.")
        return sorted(set(keys))
