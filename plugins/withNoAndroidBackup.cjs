const fs = require('node:fs');
const path = require('node:path');

const {
  withAndroidManifest,
  withDangerousMod,
} = require('expo/config-plugins');

const domains = [
  'root',
  'file',
  'database',
  'sharedpref',
  'external',
  'device_root',
  'device_file',
  'device_database',
  'device_sharedpref',
];

const exclusions = domains.map(
  domain => `    <exclude domain="${domain}" path="." />`
).join('\n');

module.exports = function withNoAndroidBackup(config) {
  config = withAndroidManifest(config, config => {
    const app = config.modResults.manifest.application[0];

    app.$['android:allowBackup'] = 'false';
    app.$['android:hasFragileUserData'] = 'false';
    app.$['android:fullBackupContent'] =
      '@xml/budget_no_backup_legacy';
    app.$['android:dataExtractionRules'] =
      '@xml/budget_no_backup_rules';

    return config;
  });

  return withDangerousMod(config, [
    'android',
    async config => {
      const dir = path.join(
        config.modRequest.platformProjectRoot,
        'app/src/main/res/xml'
      );

      fs.mkdirSync(dir, { recursive: true });

      fs.writeFileSync(
        path.join(dir, 'budget_no_backup_legacy.xml'),
        `<full-backup-content>\n${exclusions}\n</full-backup-content>\n`
      );

      fs.writeFileSync(
        path.join(dir, 'budget_no_backup_rules.xml'),
        `<data-extraction-rules>
  <cloud-backup>
${exclusions}
  </cloud-backup>
  <device-transfer>
${exclusions}
  </device-transfer>
</data-extraction-rules>
`
      );

      return config;
    },
  ]);
};
